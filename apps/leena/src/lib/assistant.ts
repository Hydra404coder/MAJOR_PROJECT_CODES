import { z } from "zod";
import { scenes, templates, type Scene, type TemplateId } from "./engine";
export const requestSchema = z.object({
  messages: z
    .array(
      z.object({
        role: z.enum(["user", "assistant"]),
        text: z.string().min(1).max(3000),
      }),
    )
    .min(1)
    .max(8),
  scene: z.enum(["warehouse", "hospital", "lab"]),
  stationNames: z.record(z.string(), z.string().max(48)).default({}),
  disabledTemplates: z.array(z.string()).max(6).default([]),
  mission: z
    .object({
      name: z.string().max(80),
      status: z.string().max(20),
      distance: z.number().nonnegative(),
      visited: z.array(z.string()).max(20),
    })
    .nullable(),
  language: z.enum(["en-IN", "hi-IN", "kn-IN"]),
});
export const responseSchema = z.object({
  text: z.string().min(1).max(3000),
  proposal: z
    .object({
      template: z.string(),
      destinations: z.array(z.string()).min(1).max(4),
    })
    .nullable(),
});
export function validateProposal(
  proposal: { template: string; destinations: string[] } | null,
  scene: Scene,
  disabled: string[],
) {
  if (!proposal) return null;
  if (
    !templates.some((t) => t.id === proposal.template) ||
    disabled.includes(proposal.template) ||
    !proposal.destinations.length ||
    !proposal.destinations.every((id) =>
      scene.stations.some((s) => s.id === id && s.id !== "base"),
    )
  )
    throw Error("Invalid proposal");
  return {
    template: proposal.template as TemplateId,
    destinations: [...new Set(proposal.destinations)],
  };
}
export function sceneForAssistant(data: z.infer<typeof requestSchema>) {
  const scene = scenes[data.scene];
  return {
    ...scene,
    stations: scene.stations.map((s) => ({
      ...s,
      name: data.stationNames[`${scene.id}:${s.id}`] || s.name,
    })),
  };
}
