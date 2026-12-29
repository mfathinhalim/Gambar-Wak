import type {
  CompressFormat,
  PhotoEditOptions,
  ProgressCallback,
  RemovalModel,
  UpscaleMode,
  UpscaleScale,
} from './types';

export type ProcessorJob =
  | {
      id: string;
      type: 'remove-bg';
      dataUrl: string;
      model: RemovalModel;
    }
  | {
      id: string;
      type: 'upscale';
      dataUrl: string;
      scale: UpscaleScale;
      mode: UpscaleMode;
      sharpen: number;
    }
  | {
      id: string;
      type: 'compress';
      dataUrl: string;
      format: CompressFormat;
      quality: number;
      maxDimension: number;
    }
  | {
      id: string;
      type: 'edit';
      dataUrl: string;
      options: PhotoEditOptions;
    };

export type ProcessorJobInput =
  | Omit<Extract<ProcessorJob, { type: 'remove-bg' }>, 'id'>
  | Omit<Extract<ProcessorJob, { type: 'upscale' }>, 'id'>
  | Omit<Extract<ProcessorJob, { type: 'compress' }>, 'id'>
  | Omit<Extract<ProcessorJob, { type: 'edit' }>, 'id'>;

export type ProcessorMessage =
  | { id: string; event: 'progress'; status: string; progress?: number }
  | {
      id: string;
      event: 'result';
      dataUrl: string;
      width?: number;
      height?: number;
      originalWidth?: number;
      originalHeight?: number;
      bytes?: number;
    }
  | { id: string; event: 'error'; message: string };

type PendingRequest = {
  resolve: (msg: Extract<ProcessorMessage, { event: 'result' }>) => void;
  reject: (err: Error) => void;
  onProgress?: ProgressCallback;
};

type Sender = (job: ProcessorJob) => void;

let sender: Sender | null = null;
let ready = false;
const queued: ProcessorJob[] = [];
const pending = new Map<string, PendingRequest>();
let counter = 0;

export function registerProcessorSender(fn: Sender | null): void {
  sender = fn;
  if (!fn) {
    ready = false;
  }
}

export function markProcessorReady(): void {
  ready = true;
  if (!sender) return;
  while (queued.length > 0) {
    const next = queued.shift();
    if (next) sender(next);
  }
}

export function handleProcessorMessage(raw: string): void {
  try {
    const msg = JSON.parse(raw) as ProcessorMessage | { event: 'ready' };
    if (msg.event === 'ready') {
      markProcessorReady();
      return;
    }
    const req = pending.get(msg.id);
    if (!req) return;

    if (msg.event === 'progress') {
      req.onProgress?.(msg.status, msg.progress);
      return;
    }

    pending.delete(msg.id);
    if (msg.event === 'result') {
      req.resolve(msg);
    } else if (msg.event === 'error') {
      req.reject(new Error(msg.message));
    }
  } catch {
    // Ignore malformed WebView messages
  }
}

export function runProcessorJob(
  jobInput: ProcessorJobInput,
  onProgress?: ProgressCallback
): Promise<Extract<ProcessorMessage, { event: 'result' }>> {
  const id = `job-${Date.now()}-${++counter}`;
  const job: ProcessorJob = { ...jobInput, id };

  return new Promise((resolve, reject) => {
    pending.set(id, { resolve, reject, onProgress });
    if (ready && sender) {
      sender(job);
    } else {
      queued.push(job);
    }
  });
}
