import { useEffect, RefObject } from "react";
import type { ShaderState, DynamicUniform, SavedShader } from "../types";
import { SHADER_PRESETS } from "../presets";
import { initWebGL, buildFragmentSource, injectUniforms } from "../webgl";

const LOCAL_STORAGE_KEY = "glsl-studio-saved-shaders";

interface UseShaderLifecycleParams {
  canvasRef: RefObject<HTMLCanvasElement | null>;
  shaderStateRef: RefObject<ShaderState>;
  customFragmentShaderRef: RefObject<string | null>;
  animationFrameRef: RefObject<number | undefined>;
  dynamicUniforms: DynamicUniform[];
  renderLoop: () => void;
  handleShaderError: (error: string | null) => void;
  handleRecompileShader: (newShaderCode: string) => boolean;
  setShaderCode: (code: string) => void;
  setSavedShaders: React.Dispatch<React.SetStateAction<SavedShader[]>>;
  setCriticalError: (error: string | null) => void;
}

export const useShaderLifecycle = ({
  canvasRef,
  shaderStateRef,
  customFragmentShaderRef,
  animationFrameRef,
  dynamicUniforms,
  renderLoop,
  handleShaderError,
  handleRecompileShader,
  setShaderCode,
  setSavedShaders,
  setCriticalError,
}: UseShaderLifecycleParams) => {
  // Initialize WebGL, start render loop, and load locally saved shaders
  useEffect(() => {
    let isMounted = true;

    try {
      const canvas = canvasRef.current;
      if (!canvas) {
        console.error("[useEffect:init] Canvas ref is null");
        return;
      }

      const initialCombined = buildFragmentSource(
        customFragmentShaderRef.current || SHADER_PRESETS[0].fragmentShader,
        dynamicUniforms,
      );

      if (
        initWebGL(canvas, shaderStateRef, initialCombined, handleShaderError)
      ) {
        renderLoop();
      } else {
        console.error("[useEffect:init] WebGL initialization failed");
        setCriticalError("Failed to initialize WebGL");
      }

      const loadLocalShaders = async () => {
        try {
          if (window.electronAPI) {
            const shaders = await window.electronAPI.loadShaders();
            if (isMounted) {
              setSavedShaders(shaders || []);
            }
          } else {
            const raw = localStorage.getItem(LOCAL_STORAGE_KEY);
            const parsed = raw ? JSON.parse(raw) : [];
            if (isMounted && Array.isArray(parsed)) {
              setSavedShaders(parsed);
            }
          }
        } catch (error) {
          console.error("[useEffect:init] Failed to load saved shaders:", error);
          if (isMounted) {
            setCriticalError(
              `Failed to load saved shaders: ${(error as Error).message}`,
            );
          }
        }
      };

      void loadLocalShaders();

      return () => {
        isMounted = false;
        if (animationFrameRef.current) {
          cancelAnimationFrame(animationFrameRef.current);
        }
      };
    } catch (error) {
      console.error("[useEffect:init] Exception:", error);
      setCriticalError(`Initialization failed: ${(error as Error).message}`);
    }
  }, []);

  // Recompile shader whenever the dynamic uniforms set changes
  useEffect(() => {
    try {
      if (!shaderStateRef.current.gl) {
        return;
      }

      const baseShader =
        customFragmentShaderRef.current || SHADER_PRESETS[0].fragmentShader;
      const injectedCode = injectUniforms(baseShader, dynamicUniforms);

      if (handleRecompileShader(baseShader)) {
        setShaderCode(injectedCode);
      }
    } catch (error) {
      console.error("[useEffect:recompile] EXCEPTION:", error);
      console.error("[useEffect:recompile] Stack:", (error as Error).stack);
      setCriticalError(`Recompile failed: ${(error as Error).message}`);
    }
  }, [dynamicUniforms]);
};
