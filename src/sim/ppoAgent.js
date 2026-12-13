import { OBS_DIM } from './sensors.js';
import { clamp } from './vehiclePhysics.js';

export const ACTION_DIM = 2;

/**
 * Pure JavaScript Proximal Policy Optimization (PPO-Clip) Actor-Critic Neural Network.
 * Uses Tanh MLPs (17 -> 64 -> 64 -> 2 / 1) trained via GAE + Adam.
 */
export class PPOAgent {
  constructor(seed = Date.now() & 0xfffffff) {
    this.rngState = (seed || 123456) >>> 0;
    this.logStd = new Float32Array([-0.35, -0.35]);
    this.gLogStd = new Float32Array(ACTION_DIM);
    this.mLogStd = new Float32Array(ACTION_DIM);
    this.vLogStd = new Float32Array(ACTION_DIM);

    this.adamStep = 0;
    this.updateCount = 0;
    this.lastStats = {
      updates: 0,
      actorLoss: 0,
      criticLoss: 0,
      entropy: 1.15,
      approxKl: 0,
      meanReturn: 0,
      meanStdSteer: Math.exp(-0.25),
      meanStdAccel: Math.exp(-0.25),
    };

    this.gamma = 0.992;
    this.gaeLambda = 0.96;
    this.clipEps = 0.2;
    this.entCoef = 0.0;
    this.lrActor = 8e-4;
    this.lrCritic = 1.6e-3;
    this.epochs = 5;
    this.minibatchSize = 64;

    this.actorLayers = [
      this.createLayer(OBS_DIM, 48, Math.SQRT2),
      this.createLayer(48, 48, Math.SQRT2),
      this.createLayer(48, ACTION_DIM, 0.02),
    ];
    this.criticLayers = [
      this.createLayer(OBS_DIM, 48, Math.SQRT2),
      this.createLayer(48, 48, Math.SQRT2),
      this.createLayer(48, 1, 1.0),
    ];
  }

  rand() {
    let t = (this.rngState += 0x6d2b79f5);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }

  randn() {
    const u1 = Math.max(1e-7, this.rand());
    const u2 = this.rand();
    return Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * u2);
  }

  createLayer(inDim, outDim, gain) {
    const w = new Float32Array(outDim * inDim);
    const scale = gain / Math.sqrt(inDim);
    for (let i = 0; i < w.length; i++) w[i] = this.randn() * scale;
    return {
      inDim,
      outDim,
      w,
      b: new Float32Array(outDim),
      gw: new Float32Array(outDim * inDim),
      gb: new Float32Array(outDim),
      mw: new Float32Array(outDim * inDim),
      vw: new Float32Array(outDim * inDim),
      mb: new Float32Array(outDim),
      vb: new Float32Array(outDim),
    };
  }

  forwardMLP(layers, input) {
    const activations = [input];
    let cur = input;
    for (let l = 0; l < layers.length; l++) {
      const layer = layers[l];
      const out = new Float32Array(layer.outDim);
      const isLast = l === layers.length - 1;
      for (let o = 0; o < layer.outDim; o++) {
        let sum = layer.b[o];
        const row = o * layer.inDim;
        for (let i = 0; i < layer.inDim; i++) {
          sum += layer.w[row + i] * cur[i];
        }
        out[o] = isLast ? sum : Math.tanh(sum);
      }
      activations.push(out);
      cur = out;
    }
    return { activations, output: cur };
  }

  act(obs, deterministic = false) {
    const actorFwd = this.forwardMLP(this.actorLayers, obs);
    const criticFwd = this.forwardMLP(this.criticLayers, obs);

    const mean0 = Math.tanh(actorFwd.output[0]);
    const mean1 = Math.tanh(actorFwd.output[1]);
    const std0 = Math.exp(clamp(this.logStd[0], -2.4, 0.1));
    const std1 = Math.exp(clamp(this.logStd[1], -2.4, 0.1));

    const a0 = deterministic ? mean0 : mean0 + this.randn() * std0;
    const a1 = deterministic ? mean1 : mean1 + this.randn() * std1;

    const rawAction = new Float32Array([a0, a1]);
    const logProb = gaussianLogProb(a0, mean0, std0) + gaussianLogProb(a1, mean1, std1);

    const steer = clamp(a0, -1, 1);
    const accel = clamp(a1, -1, 1);
    return {
      steer,
      throttle: accel > 0 ? accel : 0,
      brake: accel < 0 ? -accel : 0,
      rawAction,
      logProb,
      value: criticFwd.output[0],
    };
  }

  inspect(obs) {
    const actorFwd = this.forwardMLP(this.actorLayers, obs);
    const criticFwd = this.forwardMLP(this.criticLayers, obs);
    return {
      input: Array.from(obs),
      hidden1: Array.from(actorFwd.activations[1]),
      hidden2: Array.from(actorFwd.activations[2]),
      outputMean: [Math.tanh(actorFwd.output[0]), Math.tanh(actorFwd.output[1])],
      outputStd: [
        Math.exp(clamp(this.logStd[0], -2.4, 0.1)),
        Math.exp(clamp(this.logStd[1], -2.4, 0.1)),
      ],
      valueEstimate: criticFwd.output[0],
    };
  }

  trainOnTrajectories(trajectories) {
    const allObs = [];
    const allAct = [];
    const allOldLogP = [];
    const allAdv = [];
    const allRet = [];

    for (const traj of trajectories) {
      const steps = traj.transitions;
      if (steps.length === 0) continue;
      const n = steps.length;
      const adv = new Float32Array(n);
      let gae = 0;
      for (let t = n - 1; t >= 0; t--) {
        const nextVal = t === n - 1 ? traj.bootstrapValue : steps[t + 1].value;
        const mask = steps[t].done ? 0 : 1;
        const delta = steps[t].reward + this.gamma * nextVal * mask - steps[t].value;
        gae = delta + this.gamma * this.gaeLambda * mask * gae;
        adv[t] = gae;
      }
      for (let t = 0; t < n; t++) {
        allObs.push(steps[t].obs);
        allAct.push(steps[t].action);
        allOldLogP.push(steps[t].logProb);
        allAdv.push(adv[t]);
        allRet.push(adv[t] + steps[t].value);
      }
    }

    const totalN = allObs.length;
    if (totalN < 32) return null;

    let meanAdv = 0;
    let meanRet = 0;
    for (let i = 0; i < totalN; i++) {
      meanAdv += allAdv[i];
      meanRet += allRet[i];
    }
    meanAdv /= totalN;
    meanRet /= totalN;

    let varAdv = 0;
    for (let i = 0; i < totalN; i++) {
      const d = allAdv[i] - meanAdv;
      varAdv += d * d;
    }
    const stdAdv = Math.sqrt(varAdv / totalN) + 1e-8;
    for (let i = 0; i < totalN; i++) allAdv[i] = (allAdv[i] - meanAdv) / stdAdv;

    const indices = new Int32Array(totalN);
    for (let i = 0; i < totalN; i++) indices[i] = i;

    let sumActorLoss = 0;
    let sumCriticLoss = 0;
    let sumEntropy = 0;
    let sumKl = 0;
    let mbCount = 0;

    for (let ep = 0; ep < this.epochs; ep++) {
      for (let i = totalN - 1; i > 0; i--) {
        const j = Math.floor(this.rand() * (i + 1));
        const tmp = indices[i];
        indices[i] = indices[j];
        indices[j] = tmp;
      }

      for (let start = 0; start < totalN; start += this.minibatchSize) {
        const end = Math.min(totalN, start + this.minibatchSize);
        const batchLen = end - start;
        if (batchLen < 8) continue;

        this.zeroGrads(this.actorLayers);
        this.zeroGrads(this.criticLayers);
        this.gLogStd[0] = 0;
        this.gLogStd[1] = 0;

        let mbActorLoss = 0;
        let mbCriticLoss = 0;
        let mbEntropy = 0;
        let mbKl = 0;

        const std0 = Math.exp(clamp(this.logStd[0], -2.4, 0.1));
        const std1 = Math.exp(clamp(this.logStd[1], -2.4, 0.1));
        const var0 = std0 * std0;
        const var1 = std1 * std1;

        for (let b = start; b < end; b++) {
          const idx = indices[b];
          const obs = allObs[idx];
          const act = allAct[idx];
          const oldLogP = allOldLogP[idx];
          const advVal = allAdv[idx];
          const retVal = allRet[idx];

          const aFwd = this.forwardMLP(this.actorLayers, obs);
          const mean0 = Math.tanh(aFwd.output[0]);
          const mean1 = Math.tanh(aFwd.output[1]);

          const newLogP = gaussianLogProb(act[0], mean0, std0) + gaussianLogProb(act[1], mean1, std1);
          const logRatio = clamp(newLogP - oldLogP, -10, 10);
          const ratio = Math.exp(logRatio);
          const surr1 = ratio * advVal;
          const surr2 = clamp(ratio, 1 - this.clipEps, 1 + this.clipEps) * advVal;

          const ent =
            0.5 * Math.log(2 * Math.PI * Math.E * var0) +
            0.5 * Math.log(2 * Math.PI * Math.E * var1);

          mbActorLoss += -Math.min(surr1, surr2);
          mbEntropy += ent;
          mbKl += ratio - 1 - logRatio;

          const isUnclipped =
            (advVal >= 0 && ratio <= 1 + this.clipEps) ||
            (advVal < 0 && ratio >= 1 - this.clipEps);

          let dLossDMean0 = 0;
          let dLossDMean1 = 0;
          let dLossDLogStd0 = -this.entCoef;
          let dLossDLogStd1 = -this.entCoef;

          if (isUnclipped) {
            const dLossDLogP = -(ratio * advVal);
            dLossDMean0 = dLossDLogP * ((act[0] - mean0) / var0);
            dLossDMean1 = dLossDLogP * ((act[1] - mean1) / var1);
            dLossDLogStd0 += dLossDLogP * (((act[0] - mean0) ** 2) / var0 - 1);
            dLossDLogStd1 += dLossDLogP * (((act[1] - mean1) ** 2) / var1 - 1);
          }

          const dOut = new Float32Array([
            dLossDMean0 * (1 - mean0 * mean0),
            dLossDMean1 * (1 - mean1 * mean1),
          ]);
          this.backwardMLP(this.actorLayers, aFwd.activations, dOut, 1 / batchLen);
          this.gLogStd[0] += dLossDLogStd0 / batchLen;
          this.gLogStd[1] += dLossDLogStd1 / batchLen;

          const cFwd = this.forwardMLP(this.criticLayers, obs);
          const err = cFwd.output[0] - retVal;
          mbCriticLoss += 0.5 * err * err;
          this.backwardMLP(this.criticLayers, cFwd.activations, new Float32Array([err]), 1 / batchLen);
        }

        this.adamStep++;
        this.stepAdam(this.actorLayers, this.lrActor, 0.5);
        this.stepAdam(this.criticLayers, this.lrCritic, 0.5);

        for (let k = 0; k < ACTION_DIM; k++) {
          const g = clamp(this.gLogStd[k], -0.8, 0.8);
          this.mLogStd[k] = 0.9 * this.mLogStd[k] + 0.1 * g;
          this.vLogStd[k] = 0.999 * this.vLogStd[k] + 0.001 * g * g;
          const mHat = this.mLogStd[k] / (1 - Math.pow(0.9, this.adamStep));
          const vHat = this.vLogStd[k] / (1 - Math.pow(0.999, this.adamStep));
          this.logStd[k] = clamp(
            this.logStd[k] - this.lrActor * 2.2 * (mHat / (Math.sqrt(vHat) + 1e-8)),
            -1.75,
            -0.15
          );
        }

        sumActorLoss += mbActorLoss / batchLen;
        sumCriticLoss += mbCriticLoss / batchLen;
        sumEntropy += mbEntropy / batchLen;
        sumKl += mbKl / batchLen;
        mbCount++;
      }
    }

    this.updateCount++;
    const denom = Math.max(1, mbCount);
    this.lastStats = {
      updates: this.updateCount,
      actorLoss: sumActorLoss / denom,
      criticLoss: sumCriticLoss / denom,
      entropy: sumEntropy / denom,
      approxKl: sumKl / denom,
      meanReturn: meanRet,
      meanStdSteer: Math.exp(this.logStd[0]),
      meanStdAccel: Math.exp(this.logStd[1]),
    };
    return this.lastStats;
  }

  zeroGrads(layers) {
    for (const l of layers) {
      l.gw.fill(0);
      l.gb.fill(0);
    }
  }

  backwardMLP(layers, activations, dOut, scale) {
    let grad = dOut;
    for (let l = layers.length - 1; l >= 0; l--) {
      const layer = layers[l];
      const inp = activations[l];
      const nextGrad = l > 0 ? new Float32Array(layer.inDim) : null;

      for (let o = 0; o < layer.outDim; o++) {
        const g = grad[o] * scale;
        layer.gb[o] += g;
        const row = o * layer.inDim;
        for (let i = 0; i < layer.inDim; i++) {
          layer.gw[row + i] += g * inp[i];
          if (nextGrad) nextGrad[i] += g * layer.w[row + i];
        }
      }

      if (nextGrad) {
        for (let i = 0; i < nextGrad.length; i++) {
          const a = inp[i];
          nextGrad[i] *= 1 - a * a;
        }
        grad = nextGrad;
      }
    }
  }

  stepAdam(layers, lr, maxNorm) {
    let normSq = 0;
    for (const l of layers) {
      for (let i = 0; i < l.gw.length; i++) normSq += l.gw[i] * l.gw[i];
      for (let i = 0; i < l.gb.length; i++) normSq += l.gb[i] * l.gb[i];
    }
    const norm = Math.sqrt(normSq);
    const clipScale = norm > maxNorm ? maxNorm / norm : 1;

    const b1 = 0.9;
    const b2 = 0.999;
    const eps = 1e-8;
    const bc1 = 1 - Math.pow(b1, this.adamStep);
    const bc2 = 1 - Math.pow(b2, this.adamStep);

    for (const l of layers) {
      for (let i = 0; i < l.w.length; i++) {
        const g = l.gw[i] * clipScale;
        l.mw[i] = b1 * l.mw[i] + (1 - b1) * g;
        l.vw[i] = b2 * l.vw[i] + (1 - b2) * g * g;
        l.w[i] -= lr * ((l.mw[i] / bc1) / (Math.sqrt(l.vw[i] / bc2) + eps));
      }
      for (let i = 0; i < l.b.length; i++) {
        const g = l.gb[i] * clipScale;
        l.mb[i] = b1 * l.mb[i] + (1 - b1) * g;
        l.vb[i] = b2 * l.vb[i] + (1 - b2) * g * g;
        l.b[i] -= lr * ((l.mb[i] / bc1) / (Math.sqrt(l.vb[i] / bc2) + eps));
      }
    }
  }

  serialize() {
    return {
      version: 1,
      updateCount: this.updateCount,
      adamStep: this.adamStep,
      logStd: Array.from(this.logStd),
      actorLayers: this.actorLayers.map((l) => ({ w: Array.from(l.w), b: Array.from(l.b) })),
      criticLayers: this.criticLayers.map((l) => ({ w: Array.from(l.w), b: Array.from(l.b) })),
    };
  }

  deserialize(data) {
    if (!data) return;
    this.updateCount = data.updateCount ?? 0;
    this.adamStep = data.adamStep ?? 0;
    if (data.logStd?.length === ACTION_DIM) this.logStd.set(data.logStd);
    data.actorLayers?.forEach((src, i) => {
      if (this.actorLayers[i]) {
        this.actorLayers[i].w.set(src.w);
        this.actorLayers[i].b.set(src.b);
      }
    });
    data.criticLayers?.forEach((src, i) => {
      if (this.criticLayers[i]) {
        this.criticLayers[i].w.set(src.w);
        this.criticLayers[i].b.set(src.b);
      }
    });
  }
}

function gaussianLogProb(x, mean, std) {
  const z = (x - mean) / std;
  return -0.5 * z * z - Math.log(std) - 0.5 * Math.log(2 * Math.PI);
}
