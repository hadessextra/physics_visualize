import { SANDBOX_VECTOR_SCENE } from './scenes/sandboxVector';

export { SANDBOX_VECTOR_SCENE };

/** Registry of available simulation scenes. Extend as new approved physics specs are added. */
export const SCENE_REGISTRY = [SANDBOX_VECTOR_SCENE] as const;

export type RegisteredScene = (typeof SCENE_REGISTRY)[number];
export type RegisteredSceneId = RegisteredScene['id'];

export function getSceneById(id: RegisteredSceneId): RegisteredScene {
  const found = SCENE_REGISTRY.find((scene) => scene.id === id);
  return found ?? SANDBOX_VECTOR_SCENE;
}
