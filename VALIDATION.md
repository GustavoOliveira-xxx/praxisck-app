# Validação do pacote — 14/12/2026

Verificações efetivamente feitas neste ambiente:

- GLBs abertos como cenas pelo trimesh: corpo 67 geometrias/14.100 triângulos, totem 15 geometrias/2.076 triângulos.
- Headers glTF 2.0, tamanho de container, limites dos bufferViews, nós-alvo, valores finitos, número de keys, tempos crescentes e quaternions unitários verificados nos 35 clips (21 corpo + 14 totem).
- Manifestos conferidos com nomes e duração máxima real dos clips.
- SVGs v0.3 analisados como XML, sem elementos raster image: cabeça 37 paths (inclui shapes adicionais), visor 15 paths; 68.058 e 64.801 bytes. PNGs rasterizados e inspecionados visualmente. A simplificação reduz a densidade de paths pixelados, mas não garante rig facial pronto.
- Totem renderizado a partir da geometria/UV/material em três vistas por renderizador CPU; aparência frontal próxima da referência, laterais/traseira aproximadas e pedestal de design novo. Preview do corpo preservado da v0.2.
- Especificação consolidada com fontes originais e precedência das 14 decisões. Não contém aplicativo implementado.

Não realizados: teste de importação/render/animação no Blender, validação visual frame a frame dos 35 clips, testes na GPU/PC do responsável, auditoria de licenças do personagem, build do software ou verificação da chave/API Gemini. O modelo completo não foi remodelado nesta rodada; é a v0.2 preservada. O totem é uma derivação com cabeça e base próprias, não uma reconstrução high-poly. Não há lip sync/expressões faciais 3D nem arquivo .blend pré-gerado. Scripts de importação fornecidos para uso local. Nenhum percentual de fidelidade é alegado.
