// Tipos mínimos dos módulos visuais compartilhados com a landing (JS puro).
declare module "*/shared/emblema.js" {
  export function emblemaSVG(id: string, opcoes?: { raios?: boolean }): string;
}
declare module "*/shared/icones.js" {
  export function icone(nome: string, classe?: string): string;
  export function preencherIcones(raiz?: ParentNode): void;
}
declare module "*/shared/fundo.js" {
  export function montarFundo(c: HTMLCanvasElement, o?: { forca?: number; escala?: number; fps?: number }): { pulso(): void; destruir(): void };
}
declare module "*/shared/desempenho.js" {
  export function qualidade(): number;
  export function aoMudarQualidade(fn: (n: number) => void): () => void;
}
interface ControlePersonagem {
  modo: "3d" | "svg";
  estado(nome: string): void;
  girar?(rad: number): void;
  falar?(texto: string): void;
  olhar?(alvo: "editor" | "terminal", segundos?: number): void;
  pausar?(p: boolean): void;
  destruir(): void;
}
declare module "*/shared/mascote.js" {
  export function montarMascote(host: HTMLElement, o: Record<string, unknown>): Promise<ControlePersonagem>;
  export const ESTADOS_TOTEM: Record<string, string>;
}
declare module "*/shared/personagem.js" {
  export function montarPersonagem(host: HTMLElement, o: Record<string, unknown>): Promise<ControlePersonagem>;
}
declare module "*/shared/jj.js" {
  export function montarJJ(host: HTMLElement, o: Record<string, unknown>): Promise<ControlePersonagem>;
}
