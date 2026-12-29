export type ProgressCallback = (status: string, progress?: number) => void;

export type RemovalModel = 'isnet_quint8' | 'isnet_fp16';

export type UpscaleMode = 'lanczos' | 'ai';

export type UpscaleScale = 2 | 3 | 4;

export type ImageDimensions = {
  width: number;
  height: number;
};

export type UpscaleResult = {
  uri: string;
  width: number;
  height: number;
  originalWidth: number;
  originalHeight: number;
};

export type CompressFormat = 'image/jpeg' | 'image/webp' | 'image/png';

export type CompressOptions = {
  format?: CompressFormat;
  quality?: number;
  maxDimension?: number;
  onProgress?: ProgressCallback;
};

export type CompressResult = {
  uri: string;
  width: number;
  height: number;
  originalWidth: number;
  originalHeight: number;
  originalBytes: number;
  compressedBytes: number;
  format: CompressFormat;
};

export type EditPreset = 'none' | 'bw' | 'sepia' | 'warm' | 'cool' | 'vivid';

export type PhotoEditOptions = {
  preset: EditPreset;
  brightness: number; // -100..100
  contrast: number; // -100..100
  saturation: number; // -100..100
  blur: number; // 0..10
  rotate: 0 | 90 | 180 | 270;
  flipX: boolean;
  flipY: boolean;
};

export type PhotoEditResult = {
  uri: string;
  width: number;
  height: number;
};
