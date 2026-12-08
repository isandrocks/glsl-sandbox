import { RefObject } from "react";
import type {
  SavedShader,
  ShaderState,
  DynamicUniform,
  EffectLayer,
} from "../types";
import type { ShaderPreset } from "../presets";
import { ensureUniformTypes } from "../utils/shaderUtils";
import { buildFragmentSource, recompileShader } from "../webgl";

const LOCAL_STORAGE_KEY = "glsl-studio-saved-shaders";

export const createShaderLoadHandlers = (
  customFragmentShaderRef: RefObject<string | null>,
  shaderStateRef: RefObject<ShaderState>,
  setShaderCode: (code: string) => void,
  setDynamicUniforms: React.Dispatch<React.SetStateAction<DynamicUniform[]>>,
  setLayers: React.Dispatch<React.SetStateAction<EffectLayer[]>>,
  setCurrentShaderId: React.Dispatch<React.SetStateAction<string | null>>,
  setSavedShaders: React.Dispatch<React.SetStateAction<SavedShader[]>>,
  setShaderError: (error: string) => void,
  setCriticalError: (error: string | null) => void,
) => {
  const loadPreset = (preset: ShaderPreset) => {
    try {
      customFragmentShaderRef.current = preset.fragmentShader;
      setShaderCode(preset.fragmentShader);
      setDynamicUniforms(ensureUniformTypes(preset.defaultUniforms));
      setLayers([]); // Clear layers when loading a preset
      setCurrentShaderId(null); // Presets are not saved shaders
      setShaderError("");
    } catch (error) {
      console.error("[loadPreset] Error:", error);
      setCriticalError(`Failed to load preset: ${(error as Error).message}`);
    }
  };

  const loadSavedShader = (shader: SavedShader) => {
    try {
      customFragmentShaderRef.current = shader.fragmentShader;
      setShaderCode(shader.fragmentShader);

      const uniformsWithTypes = ensureUniformTypes(shader.dynamicUniforms);
      setDynamicUniforms(uniformsWithTypes);
      setLayers(shader.layers || []); // Restore layers or clear if none
      setCurrentShaderId(shader.id);
      setShaderError("");

      // Recompile shader
      if (shaderStateRef.current.gl) {
        const source = buildFragmentSource(
          shader.fragmentShader,
          uniformsWithTypes,
        );
        const success = recompileShader(
          shaderStateRef.current.gl,
          shaderStateRef,
          source,
          (error) => {
            if (error) {
              setShaderError(error);
            }
          },
        );
        if (!success) {
          setCriticalError("Failed to load shader - compilation error");
        }
      }
    } catch (error) {
      console.error("[loadSavedShader] Error:", error);
      setCriticalError(`Failed to load shader: ${(error as Error).message}`);
    }
  };

  const saveShader = async (shader: SavedShader) => {
    try {
      if (window.electronAPI) {
        const result = await window.electronAPI.saveShader(shader);
        if (!result.success) {
          setCriticalError(result.error || "Failed to save shader");
          return;
        }
        setSavedShaders(result.shaders);
        setCurrentShaderId(shader.id);
      } else {
        setSavedShaders((prev) => {
          const existingIndex = prev.findIndex((s) => s.id === shader.id);
          const next =
            existingIndex >= 0
              ? prev.map((s) =>
                  s.id === shader.id ? { ...shader, updatedAt: Date.now() } : s,
                )
              : [...prev, shader];
          localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(next));
          return next;
        });
        setCurrentShaderId(shader.id);
      }
    } catch (error) {
      console.error("[saveShader] Error:", error);
      setCriticalError(`Failed to save shader: ${(error as Error).message}`);
    }
  };

  const deleteSavedShader = async (id: string) => {
    try {
      if (window.electronAPI) {
        const result = await window.electronAPI.deleteShader(id);
        if (!result.success) {
          setCriticalError(result.error || "Failed to delete shader");
          return;
        }
        setSavedShaders(result.shaders);
      } else {
        setSavedShaders((prev) => {
          const next = prev.filter((s) => s.id !== id);
          localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(next));
          return next;
        });
      }
      setCurrentShaderId((prev) => (prev === id ? null : prev));
    } catch (error) {
      console.error("[deleteSavedShader] Error:", error);
      setCriticalError(`Failed to delete shader: ${(error as Error).message}`);
    }
  };

  return {
    loadPreset,
    loadSavedShader,
    saveShader,
    deleteSavedShader,
  };
};
