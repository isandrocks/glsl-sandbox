import { RefObject } from "react";
import type { DynamicUniform } from "../types";
import { buildFragmentSource } from "../webgl";

const downloadBlobFallback = (blob: Blob, filename: string): void => {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
};

export const createElectronHandlers = (
  startTimeRef: RefObject<number>,
  paramsRef: RefObject<{ paused: boolean; pausedTime: number }>,
  setParams: React.Dispatch<
    React.SetStateAction<{ paused: boolean; pausedTime: number }>
  >,
  customFragmentShaderRef: RefObject<string | null>,
  shaderCodeRef: RefObject<string>,
  dynamicUniformsRef: RefObject<DynamicUniform[]>,
  captureShader: () => Promise<Uint8Array | null>,
  setExportError: (error: string) => void,
  setExportStatus: (status: string) => void,
) => {
  const handlePauseChange = (checked: boolean) => {
    if (checked) {
      setParams((prev) => ({
        ...prev,
        pausedTime: (Date.now() - startTimeRef.current) / 1000.0,
        paused: true,
      }));
    } else {
      startTimeRef.current = Date.now() - paramsRef.current.pausedTime * 1000;
      setParams((prev) => ({
        ...prev,
        paused: false,
      }));
    }
  };

  const handleExportPng = async (defaultFileName = "shader.png") => {
    setExportError("");
    setExportStatus("");
    try {
      const imageData = await captureShader();
      if (!imageData || imageData.length === 0) {
        setExportError("Failed to capture shader image");
        return;
      }

      if (window.electronAPI) {
        const result = await window.electronAPI.exportPng(
          imageData,
          defaultFileName,
        );
        if (result.error) {
          setExportError(result.error);
        } else if (!result.canceled && result.filePath) {
          setExportStatus("PNG exported successfully");
        }
      } else {
        const blob = new Blob([imageData], { type: "image/png" });
        downloadBlobFallback(blob, defaultFileName);
        setExportStatus("PNG exported successfully");
      }
    } catch (error) {
      console.error("[handleExportPng] Error:", error);
      setExportError(
        `Failed to export PNG: ${(error as Error).message || "Unknown error"}`,
      );
    }
  };

  const handleExportGlsl = async (defaultFileName = "shader.glsl") => {
    setExportError("");
    setExportStatus("");
    try {
      const baseSource =
        customFragmentShaderRef.current || shaderCodeRef.current;
      const glslSource = buildFragmentSource(
        baseSource,
        dynamicUniformsRef.current,
      );

      if (window.electronAPI) {
        const result = await window.electronAPI.exportGlsl(
          glslSource,
          defaultFileName,
        );
        if (result.error) {
          setExportError(result.error);
        } else if (!result.canceled && result.filePath) {
          setExportStatus("GLSL shader exported successfully");
        }
      } else {
        const blob = new Blob([glslSource], { type: "text/plain;charset=utf-8" });
        downloadBlobFallback(blob, defaultFileName);
        setExportStatus("GLSL shader exported successfully");
      }
    } catch (error) {
      console.error("[handleExportGlsl] Error:", error);
      setExportError(
        `Failed to export GLSL: ${(error as Error).message || "Unknown error"}`,
      );
    }
  };

  const handleResizeWindow = async (width: number, height: number) => {
    try {
      await window.electronAPI?.resizeWindow(width, height);
    } catch (error) {
      console.error("[handleResizeWindow] Error:", error);
    }
  };

  return {
    handlePauseChange,
    handleExportPng,
    handleExportGlsl,
    handleResizeWindow,
  };
};
