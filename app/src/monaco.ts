// Monaco empacotado localmente (funciona offline). Só o worker base é
// necessário: Java usa o tokenizador Monarch embutido. Autocomplete
// semântico via LSP chega no M2 (RF-015); até lá não simulamos sugestões.
import "monaco-editor/esm/vs/editor/editor.all.js";
import "monaco-editor/esm/vs/basic-languages/java/java.contribution.js";
import "monaco-editor/esm/vs/basic-languages/markdown/markdown.contribution.js";
// só para colorir as analogias com JavaScript da Academy
import "monaco-editor/esm/vs/basic-languages/javascript/javascript.contribution.js";
import * as monaco from "monaco-editor/esm/vs/editor/editor.api.js";
import EditorWorker from "monaco-editor/esm/vs/editor/editor.worker?worker";

(self as unknown as { MonacoEnvironment: unknown }).MonacoEnvironment = { getWorker: () => new EditorWorker() };

monaco.editor.defineTheme("praxis", {
  base: "vs-dark",
  inherit: true,
  rules: [
    { token: "keyword", foreground: "c49cff" },
    { token: "type", foreground: "f5b84d" },
    { token: "type.identifier", foreground: "f5b84d" },
    { token: "string", foreground: "8bea48" },
    { token: "number", foreground: "ff9e64" },
    { token: "comment", foreground: "6c7684", fontStyle: "italic" },
    { token: "annotation", foreground: "6cb6ff" },
    { token: "delimiter", foreground: "a7b1bd" },
  ],
  colors: {
    "editor.background": "#12151b",
    "editor.foreground": "#e9eef2",
    "editorLineNumber.foreground": "#4a5361",
    "editorLineNumber.activeForeground": "#a7b1bd",
    "editor.lineHighlightBackground": "#8bea480d",
    "editor.lineHighlightBorder": "#00000000",
    "editorCursor.foreground": "#8bea48",
    "editor.selectionBackground": "#8bea4833",
    "editor.inactiveSelectionBackground": "#8bea481a",
    "editorIndentGuide.background1": "#232a34",
    "editorIndentGuide.activeBackground1": "#3a4454",
    "editorGutter.background": "#12151b",
    "editorWidget.background": "#1c222b",
    "editorWidget.border": "#2f3845",
    "editorError.foreground": "#ff6b6b",
    "editorWarning.foreground": "#f5b84d",
    "scrollbarSlider.background": "#ffffff14",
    "scrollbarSlider.hoverBackground": "#ffffff24",
    "minimap.background": "#0f1217",
  },
});

export { monaco };

export function linguagemDe(rel: string) {
  if (rel.endsWith(".java")) return "java";
  if (rel.endsWith(".md")) return "markdown";
  return "plaintext";
}
