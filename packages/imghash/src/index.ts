import { readFile } from "node:fs/promises";
import { getImageData, imageFromBuffer } from "@canvas/image";
import blockhash, { type ImageData } from "blockhash-core";
import imageType from "image-type";
import jpeg from "jpeg-js";
import { TaskEither, taskLeft, taskRight } from "ok-fp";

const JPEG_MIME_TYPE = "image/jpeg";
const JPEG_MAX_MEMORY_USAGE_MB = 1024;

const HEX_BINARY_LOOKUP = {
  0: "0000",
  1: "0001",
  2: "0010",
  3: "0011",
  4: "0100",
  5: "0101",
  6: "0110",
  7: "0111",
  8: "1000",
  9: "1001",
  a: "1010",
  b: "1011",
  c: "1100",
  d: "1101",
  e: "1110",
  f: "1111",
  A: "1010",
  B: "1011",
  C: "1100",
  D: "1101",
  E: "1110",
  F: "1111",
} as const;

const BINARY_TO_HEX_LOOKUP = {
  "0000": "0",
  "0001": "1",
  "0010": "2",
  "0011": "3",
  "0100": "4",
  "0101": "5",
  "0110": "6",
  "0111": "7",
  1000: "8",
  1001: "9",
  1010: "a",
  1011: "b",
  1100: "c",
  1101: "d",
  1110: "e",
  1111: "f",
} as const;

export type Format = "hex" | "binary";
const DEFAULT_FORMAT: Format = "hex";
const DEFAULT_BITS = 8;

export type HashFileOptions = {
  bits?: number;
  format?: Format;
};

export async function hashFile(
  filepath: string | Buffer,
  options?: HashFileOptions,
) {
  const { format = DEFAULT_FORMAT, bits = DEFAULT_BITS } = options || {};

  if (format !== "hex" && format !== "binary") {
    throw new Error(
      `Unsupported format: ${format}. Supported formats are: "hex" or "binary"`,
    );
  }

  if (!Number.isInteger(bits) || bits <= 0 || bits % 4 !== 0) {
    throw new Error(
      `Invalid bit-length: ${bits}. The number of bits must be a positive multiple of 4.`,
    );
  }

  const result = await readFileData(filepath)
    .flatMap(decodeImage)
    .map((imageData) => {
      const hexHash = hashRaw(imageData, bits);
      if (format === "binary") {
        return hexToBinary(hexHash);
      }
      return hexHash;
    })
    .run();

  return result.match(
    (error) => {
      throw error;
    },
    (hash) => hash,
  );
}

function readFileData(filepath: string | Buffer): TaskEither<unknown, Buffer> {
  return Buffer.isBuffer(filepath)
    ? taskRight(filepath)
    : TaskEither.fromPromise<Buffer>(() => readFile(filepath));
}

function decodeImage(fileData: Buffer): TaskEither<unknown, ImageData> {
  return TaskEither.fromPromise(
    async (): Promise<ImageData | undefined> =>
      getImageData(await imageFromBuffer(fileData)),
  )
    .filterOrElse(
      (data): data is ImageData => Boolean(data),
      () => new Error("Empty image"),
    )
    .orElse((primaryError) => tryDecodeJpeg(fileData, primaryError));
}

function tryDecodeJpeg(
  fileData: Buffer,
  primaryError: unknown,
): TaskEither<unknown, ImageData> {
  return TaskEither.fromPromise(() => imageType(fileData)).flatMap((type) =>
    type?.mime === JPEG_MIME_TYPE
      ? TaskEither.fromPromise(
          async (): Promise<ImageData> =>
            jpeg.decode(fileData, {
              maxMemoryUsageInMB: JPEG_MAX_MEMORY_USAGE_MB,
            }),
        )
      : taskLeft<unknown, ImageData>(primaryError),
  );
}

export function hashRaw(data: ImageData, bits: number) {
  return blockhash.bmvbhash(data, bits);
}

export function hexToBinary(s: string): string {
  let ret = "";
  for (let i = 0; i < s.length; i++) {
    if (Object.hasOwn(HEX_BINARY_LOOKUP, s[i]!)) {
      ret += HEX_BINARY_LOOKUP[s[i]! as keyof typeof HEX_BINARY_LOOKUP];
    }
  }
  return ret;
}

export function binaryToHex(s: string): string {
  let ret = "";
  for (let i = 0; i < s.length; i += 4) {
    const chunk = s.slice(i, i + 4);
    if (Object.hasOwn(BINARY_TO_HEX_LOOKUP, chunk)) {
      ret += BINARY_TO_HEX_LOOKUP[chunk as keyof typeof BINARY_TO_HEX_LOOKUP];
    }
  }
  return ret;
}
