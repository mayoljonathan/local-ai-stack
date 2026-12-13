import { config } from "../config.js";
import { z } from "zod";

const count = z.number().int().nonnegative();
const runtime = z.object({
  models: z.array(
    z.object({
      name: z.string(),
      size: count,
      size_vram: count,
      context_length: count.optional(),
    }),
  ),
});

export async function readOllamaStatus() {
  const url = new URL("/api/ps", config.OLLAMA_BASE_URL);
  const response = await fetch(url, { signal: AbortSignal.timeout(5000) });
  if (!response.ok) throw Error("Ollama HTTP " + response.status);
  const { models } = runtime.parse(await response.json());
  return {
    checkedAt: new Date().toISOString(),
    loadedModelCount: models.length,
    models: models.map(({ name, size, size_vram, context_length }) => ({
      name,
      contextTokens: context_length ?? null,
      modelMemoryBytes: size,
      vramBytes: size_vram,
      placement:
        !size || size_vram > size
          ? "unknown"
          : size_vram === size
            ? "GPU only"
            : size_vram === 0
              ? "CPU only"
              : "CPU and GPU",
    })),
  };
}
export async function listModels() {
  const response = await fetch(new URL("/api/tags", config.OLLAMA_BASE_URL), {
    signal: AbortSignal.timeout(5000),
  });
  if (!response.ok) throw Error("Ollama HTTP " + response.status);
  const { models } = z
    .object({
      models: z.array(
        z.object({
          name: z.string(),
          size: count,
          details: z
            .object({
              parameter_size: z.string().optional(),
              quantization_level: z.string().optional(),
            })
            .optional(),
        }),
      ),
    })
    .parse(await response.json());
  return {
    installedModelCount: models.length,
    models: models.map((m) => ({
      name: m.name,
      sizeBytes: m.size,
      parameters: m.details?.parameter_size,
      quantization: m.details?.quantization_level,
    })),
  };
}
