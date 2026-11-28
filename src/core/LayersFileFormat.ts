import { z } from "zod";
import type { Layer, LayersFile, ParseResult } from "./model/layers";
import { STATUSES } from "./model/layers";
import { TextUtils } from "./TextUtils";

export class LayersFileFormat {

  private static readonly rangeSchema = z
    .object({
      file: z.string().min(1),
      start: z.number().int().positive(),
      end: z.number().int().positive(),
    })
    .refine((range) => range.end >= range.start, {
      message: '"end" must not be before "start"',
    });

  private static readonly layerSchema = z.object({
    name: z.string().trim().min(1),
    status: z.enum(STATUSES).default("unreviewed"),
    ranges: z.array(LayersFileFormat.rangeSchema).default([]),
    needsFixing: z.array(z.string().min(1)).optional(),
  });

  private static readonly fileSchema = z
    .object({
      version: z.literal(1),
      layers: z.array(LayersFileFormat.layerSchema),
    })
    .superRefine((file, ctx) =>
      LayersFileFormat.rejectDuplicateNames(file.layers, ctx),
    );

  static parse(text: string): ParseResult {
    const json = LayersFileFormat.readJson(text);
    if (!json.ok) return json;
    const result = LayersFileFormat.fileSchema.safeParse(json.value);
    if (result.success) return { ok: true, value: result.data };
    return {
      ok: false,
      error: LayersFileFormat.describeFirstProblem(result.error),
    };
  }

  static serialize(file: LayersFile): string {
    const layers = file.layers.map((layer) =>
      LayersFileFormat.inKeyOrder(layer),
    );
    const json = JSON.stringify({ version: 1, layers }, null, 2);
    return `${LayersFileFormat.oneRangePerLine(json)}\n`;
  }

  private static readJson(
    text: string,
  ): { ok: true; value: unknown } | { ok: false; error: string } {
    try {
      return { ok: true, value: JSON.parse(text) };
    } catch (error) {
      return {
        ok: false,
        error: `Invalid JSON: ${TextUtils.errorMessage(error)}`,
      };
    }
  }

  private static describeFirstProblem(error: z.ZodError): string {
    const issue = error.issues[0];
    if (!issue) return "Invalid layers file";
    const where = issue.path.length > 0 ? `${issue.path.join(".")}: ` : "";
    return `${where}${issue.message}`;
  }

  private static rejectDuplicateNames(
    layers: readonly { name: string }[],
    ctx: z.RefinementCtx,
  ): void {
    const seen = new Set<string>();
    layers.forEach((layer, index) => {
      if (seen.has(layer.name)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: `Duplicate layer name "${layer.name}"`,
          path: ["layers", index, "name"],
        });
      }
      seen.add(layer.name);
    });
  }

  private static inKeyOrder(layer: Layer): Layer {
    const { name, status, needsFixing, ranges } = layer;
    return needsFixing?.length
      ? { name, status, needsFixing, ranges }
      : { name, status, ranges };
  }

  private static oneRangePerLine(json: string): string {
    return json.replace(
      /\{\s*"file": ("(?:[^"\\]|\\.)*"),\s*"start": (\d+),\s*"end": (\d+)\s*\}/g,
      '{ "file": $1, "start": $2, "end": $3 }',
    );
  }
}
