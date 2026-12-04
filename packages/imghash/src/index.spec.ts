import fs from "node:fs";
import type * as CanvasImage from "@canvas/image";
import { getImageData } from "@canvas/image";
import leven from "leven";
import { afterEach, describe, expect, it, vi } from "vitest";
import { binaryToHex, hashFile, hexToBinary } from "./index";

vi.mock("@canvas/image", async (importOriginal) => {
  const actual = await importOriginal<typeof CanvasImage>();
  return { ...actual, getImageData: vi.fn(actual.getImageData) };
});

describe("imghash", () => {
  describe("hashFile", () => {
    it.each([
      ["jpeg", "../../../assets/absolut1"],
      ["png", "../../../assets/castle1.png"],
      ["bmp", "../../../assets/castle1.bmp"],
    ])("should create hash for %s", async (_fileType, filePath) => {
      const hash = await hashFile(`${__dirname}/${filePath}`);
      expect(hash).toBeDefined();
    });

    it("should create close hashes for the same image but in a different format", async () => {
      const h1 = await hashFile(`${__dirname}/../../../assets/castle1.png`);
      const h2 = await hashFile(`${__dirname}/../../../assets/castle1.bmp`);
      const dist = leven(h1, h2);
      expect(dist).toBeLessThan(12);
    });

    it("should create same hashes the same images", async () => {
      const h1 = await hashFile(`${__dirname}/../../../assets/castle1.png`);
      const h2 = await hashFile(`${__dirname}/../../../assets/castle2.png`);
      expect(h1).toBe(h2);
    });

    it("should create different hashes different images", async () => {
      const h1 = await hashFile(`${__dirname}/../../../assets/castle1.png`);
      const h2 = await hashFile(`${__dirname}/../../../assets/absolut1`);
      const dist = leven(h1, h2);
      expect(dist).toBeGreaterThan(12);
    });

    it("should create close hashes similar images", async () => {
      const h1 = await hashFile(`${__dirname}/../../../assets/absolut2`);
      const h2 = await hashFile(`${__dirname}/../../../assets/absolut1`);
      const dist = leven(h1, h2);
      expect(dist).not.toBe(0);
      expect(dist).toBeLessThan(14);
    });

    it("should support binary output", async () => {
      const h1 = await hashFile(`${__dirname}/../../../assets/absolut1`, {
        format: "hex",
      });
      const h2 = await hashFile(`${__dirname}/../../../assets/absolut1`, {
        format: "binary",
      });
      expect(h1).not.toBe(h2);
    });

    /**
     * pngcheck shows this image to have 4-bit palette color type which png-js doesn't handle well:
     * pngcheck test/files/Arius.png
     * OK: test/files/Arius.png (150x200, 4-bit palette, non-interlaced, 14.7%).
     *
     * see: https://github.com/commonsmachinery/blockhash-js/issues/7
     */
    it("should hash palette based pngs correctly", async () => {
      const h1 = await hashFile(`${__dirname}/../../../assets/Arius.png`, {
        bits: 16,
        format: "hex",
      });
      const h2 =
        "0ff91ff10ff1008300018fd986d79ddf9e058fc30fc30fc3dfc3c3c30b831783";
      expect(h1).toBe(h2);
    });

    /**
     * For some jpeg images, cwasm-jpeg-turbo throws longjmp error due to a bug in WebAssembly.
     * Added a workaround to use alternate libraries to read such images.
     *
     * see: https://github.com/LinusU/cwasm-jpeg-turbo/issues/2
     * see: https://github.com/pwlmaciejewski/imghash/issues/21
     */
    it("should not throw longjmp error", async () => {
      const h1 = await hashFile(
        `${__dirname}/../../../assets/longjmperror.jpg`,
        { bits: 8 },
      );
      const h2 = await hashFile(
        `${__dirname}/../../../assets/longjmperror.jpg`,
        { bits: 16 },
      );
      expect(h1).toHaveLength(16);
      expect(h2).toHaveLength(64);
    });

    it("should support validate output format", () => {
      return expect(
        // @ts-expect-error invalid format must still throw at runtime
        hashFile(`${__dirname}/../../../assets/absolut1`, { format: "foo" }),
      ).rejects.toThrow(/Unsupported format: foo/);
    });

    it("should support variable bits length", async () => {
      const h1 = await hashFile(`${__dirname}/../../../assets/absolut1`, {
        bits: 8,
      });
      const h2 = await hashFile(`${__dirname}/../../../assets/absolut1`, {
        bits: 16,
      });
      expect(h1.length * 4).toBe(h2.length);
    });

    it.each([10, 0, -4, 4.5, Number.NaN])(
      "should validate bit length %s",
      (bits) =>
        expect(
          hashFile(`${__dirname}/../../../assets/absolut1`, { bits }),
        ).rejects.toThrow(/Invalid bit-length/),
    );

    it("should accept Buffer input", async () => {
      const buffer = fs.readFileSync(`${__dirname}/../../../assets/absolut1`);
      const hash = await hashFile(buffer);
      expect(hash).not.toBeNull();
    });

    describe("decode failures", () => {
      it("should reject with the decoder Error for a non-image buffer", async () => {
        const error = await hashFile(Buffer.from("not an image")).catch(
          (e: unknown) => e,
        );
        expect(error).toBeInstanceOf(Error);
        expect((error as Error).message).toBe("Unknown file format");
      });

      it("should reject with the decoder Error for an empty buffer", async () => {
        const error = await hashFile(Buffer.alloc(0)).catch((e: unknown) => e);
        expect(error).toBeInstanceOf(Error);
        expect((error as Error).message).toBe("Unknown file format");
      });

      it("should reject with the JPEG decoder Error for a truncated jpeg", async () => {
        const truncated = fs
          .readFileSync(`${__dirname}/../../../assets/absolut1`)
          .subarray(0, 300);
        const error = await hashFile(truncated).catch((e: unknown) => e);
        expect(error).toBeInstanceOf(Error);
        // jpeg-js reports "unknown JPEG marker"; the primary decoder says
        // "Not implemented", so this fails if the fallback is skipped.
        expect((error as Error).message).toMatch(/JPEG marker/);
      });

      it("should reject with the fs Error for a missing file", async () => {
        const error = await hashFile(
          `${__dirname}/../../../assets/does-not-exist`,
        ).catch((e: unknown) => e);
        expect(error).toBeInstanceOf(Error);
        expect((error as NodeJS.ErrnoException).code).toBe("ENOENT");
      });

      it.each([
        ["png", "castle1.png", 200],
        ["bmp", "castle1.bmp", 40],
      ])(
        "should reject with the decoder Error for a truncated %s",
        async (_type, file, length) => {
          const truncated = fs
            .readFileSync(`${__dirname}/../../../assets/${file}`)
            .subarray(0, length);
          const error = await hashFile(truncated).catch((e: unknown) => e);
          expect(error).toBeInstanceOf(Error);
          expect((error as Error).message).toMatch(
            /Failed to decode (png|bmp) image/,
          );
        },
      );

      describe("when the image decoder returns no image data", () => {
        afterEach(() => {
          vi.mocked(getImageData).mockReset();
        });

        it("should fall back to the jpeg decoder for a jpeg", async () => {
          vi.mocked(getImageData).mockReturnValueOnce(undefined);
          const hash = await hashFile(`${__dirname}/../../../assets/absolut1`);
          expect(hash).toMatch(/^[0-9a-f]{16}$/);
        });

        it("should reject with an Error for a non-jpeg image", async () => {
          vi.mocked(getImageData).mockReturnValueOnce(undefined);
          const error = await hashFile(
            `${__dirname}/../../../assets/castle1.png`,
          ).catch((e: unknown) => e);
          expect(error).toBeInstanceOf(Error);
          expect((error as Error).message).toBe("Empty image");
        });
      });
    });
  });

  describe("hexToBinary", () => {
    it("should convert hex to binary", () => {
      expect(hexToBinary("83C3D381C38985A5")).toBe(
        "1000001111000011110100111000000111000011100010011000010110100101",
      );
    });
  });

  describe("binaryToHex", () => {
    it("should convert number in binary to hex", () => {
      expect(
        binaryToHex(
          "1000001111000011110100111000000111000011100010011000010110100101",
        ),
      ).toBe("83c3d381c38985a5");
    });
  });
});
