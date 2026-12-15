//! Ícone do J.J nos atalhos do Windows (área de trabalho, menu Iniciar e
//! barra de tarefas fixada). O instalador público usa o emblema; aqui o app,
//! no computador do usuário, grava um .ico local a partir da arte importada e
//! aponta os atalhos do Praxis CK para ele. Nada disso vai para o repositório.

use std::path::{Path, PathBuf};

/// Monta um .ico com uma única imagem PNG de 256 px (formato aceito desde o Vista).
pub fn ico_de_png(png: &[u8]) -> Vec<u8> {
    let mut v = Vec::with_capacity(22 + png.len());
    v.extend_from_slice(&[0, 0, 1, 0, 1, 0]); // reservado, tipo ícone, 1 imagem
    v.extend_from_slice(&[0, 0, 0, 0]); // 256x256 (0 = 256), sem paleta, reservado
    v.extend_from_slice(&1u16.to_le_bytes()); // planos
    v.extend_from_slice(&32u16.to_le_bytes()); // bits por pixel
    v.extend_from_slice(&(png.len() as u32).to_le_bytes());
    v.extend_from_slice(&22u32.to_le_bytes()); // onde a imagem começa
    v.extend_from_slice(png);
    v
}

pub fn caminho_ico(dados: &Path) -> PathBuf {
    dados.join("mascote").join("icone-jj.ico")
}

/// Grava o .ico (se mudou) e troca o ícone dos atalhos. Devolve quantos mudaram.
pub fn aplicar(dados: &Path, png: &[u8]) -> std::io::Result<usize> {
    let ico = caminho_ico(dados);
    let novo = ico_de_png(png);
    if std::fs::read(&ico).ok().as_deref() == Some(&novo[..]) {
        return Ok(0); // já aplicado: não roda nada a cada abertura
    }
    std::fs::create_dir_all(ico.parent().unwrap())?;
    std::fs::write(&ico, &novo)?;
    trocar_icone_dos_atalhos(&format!("{},0", ico.display()))
}

/// Volta os atalhos para o ícone do próprio programa (ao remover o personagem).
pub fn restaurar(dados: &Path) -> std::io::Result<usize> {
    let exe = std::env::current_exe()?;
    let n = trocar_icone_dos_atalhos(&format!("{},0", exe.display()))?;
    let _ = std::fs::remove_file(caminho_ico(dados));
    Ok(n)
}

#[cfg(windows)]
fn trocar_icone_dos_atalhos(icone: &str) -> std::io::Result<usize> {
    use std::os::windows::process::CommandExt;
    // script fixo; o caminho do ícone vai por variável de ambiente (nada é
    // interpolado no código). Atalhos que exigem administrador são pulados.
    const SCRIPT: &str = r#"
$ico = $env:PRAXIS_ICONE; $sh = New-Object -ComObject WScript.Shell; $n = 0
$pastas = @(
  [Environment]::GetFolderPath('Desktop'),
  [Environment]::GetFolderPath('CommonDesktopDirectory'),
  (Join-Path $env:APPDATA 'Microsoft\Windows\Start Menu\Programs'),
  (Join-Path $env:APPDATA 'Microsoft\Internet Explorer\Quick Launch\User Pinned\TaskBar'),
  (Join-Path $env:ProgramData 'Microsoft\Windows\Start Menu\Programs'))
foreach ($p in $pastas) {
  if ($p -and (Test-Path -LiteralPath $p)) {
    Get-ChildItem -LiteralPath $p -Filter 'Praxis CK*.lnk' -Recurse -ErrorAction SilentlyContinue | ForEach-Object {
      try { $l = $sh.CreateShortcut($_.FullName); $l.IconLocation = $ico; $l.Save(); $n++ } catch {}
    }
  }
}
try { Start-Process -FilePath "$env:SystemRoot\System32\ie4uinit.exe" -ArgumentList '-show' -WindowStyle Hidden } catch {}
Write-Output $n
"#;
    let raiz = std::env::var("SystemRoot").unwrap_or_else(|_| r"C:\Windows".into());
    let ps = Path::new(&raiz).join(r"System32\WindowsPowerShell\v1.0\powershell.exe");
    let out = std::process::Command::new(ps)
        .args(["-NoProfile", "-NonInteractive", "-ExecutionPolicy", "Bypass", "-Command", SCRIPT])
        .env("PRAXIS_ICONE", icone)
        .creation_flags(0x0800_0000) // sem janela de console
        .output()?;
    Ok(String::from_utf8_lossy(&out.stdout).trim().parse().unwrap_or(0))
}

#[cfg(not(windows))]
fn trocar_icone_dos_atalhos(_icone: &str) -> std::io::Result<usize> {
    Ok(0)
}

#[cfg(test)]
mod testes {
    use super::*;

    #[test]
    fn ico_com_png_tem_cabecalho_valido() {
        let png = b"\x89PNG\r\n\x1a\nfalso";
        let ico = ico_de_png(png);
        assert_eq!(&ico[..6], &[0, 0, 1, 0, 1, 0]);
        assert_eq!(u32::from_le_bytes(ico[14..18].try_into().unwrap()) as usize, png.len());
        assert_eq!(u32::from_le_bytes(ico[18..22].try_into().unwrap()), 22);
        assert_eq!(&ico[22..], png);
    }

    #[test]
    fn so_regrava_quando_muda() {
        let d = tempfile::tempdir().unwrap();
        aplicar(d.path(), b"\x89PNGum").unwrap();
        let antes = std::fs::metadata(caminho_ico(d.path())).unwrap().modified().unwrap();
        std::thread::sleep(std::time::Duration::from_millis(20));
        aplicar(d.path(), b"\x89PNGum").unwrap();
        assert_eq!(std::fs::metadata(caminho_ico(d.path())).unwrap().modified().unwrap(), antes);
    }
}
