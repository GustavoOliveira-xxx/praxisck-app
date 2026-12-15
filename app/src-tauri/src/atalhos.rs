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

/// Grava o .ico se mudou (sem mexer nos atalhos). Usado antes de marcar a janela.
pub fn gravar_ico(dados: &Path, png: &[u8]) -> std::io::Result<PathBuf> {
    let ico = caminho_ico(dados);
    let novo = ico_de_png(png);
    if std::fs::read(&ico).ok().as_deref() != Some(&novo[..]) {
        std::fs::create_dir_all(ico.parent().unwrap())?;
        std::fs::write(&ico, &novo)?;
    }
    Ok(ico)
}

/// Identidade própria da janela na barra de tarefas. Com ela o Windows não
/// agrupa a janela com o atalho do instalador (que tem o emblema) e mostra o
/// ícone da própria janela. Ao fixar na barra, o atalho fixado usa o .ico do J.J.
pub const ID_JANELA_JJ: &str = "com.consciousknowledge.praxisck.jj";

#[cfg(windows)]
mod janela {
    use std::ffi::c_void;
    use windows_sys::core::GUID;

    #[repr(C)]
    struct ChavePropriedade { fmtid: GUID, pid: u32 }
    // PROPVARIANT com VT_LPWSTR (ou VT_EMPTY)
    #[repr(C)]
    struct Valor { vt: u16, r: [u16; 3], p: *const u16, extra: usize }
    #[repr(C)]
    struct VtLoja {
        _qi: usize,
        _add_ref: usize,
        release: unsafe extern "system" fn(*mut c_void) -> u32,
        _get_count: usize,
        _get_at: usize,
        _get_value: usize,
        set_value: unsafe extern "system" fn(*mut c_void, *const ChavePropriedade, *const Valor) -> i32,
        commit: unsafe extern "system" fn(*mut c_void) -> i32,
    }
    #[link(name = "shell32")]
    extern "system" {
        fn SHGetPropertyStoreForWindow(hwnd: *mut c_void, riid: *const GUID, ppv: *mut *mut c_void) -> i32;
    }
    #[link(name = "ole32")]
    extern "system" {
        fn CoInitializeEx(reservado: *const c_void, modo: u32) -> i32;
    }
    const IID_IPROPERTYSTORE: GUID = GUID::from_u128(0x886d8eeb_8cf2_4446_8d02_cdba1dbdcf99);
    const FMTID_AUMID: GUID = GUID::from_u128(0x9f4c2855_9f79_4b39_a8d0_e1d42de1d5f3);
    const RELAUNCH_COMANDO: u32 = 2;
    const RELAUNCH_ICONE: u32 = 3;
    const RELAUNCH_NOME: u32 = 4;
    const ID: u32 = 5;

    fn largo(t: &str) -> Vec<u16> { t.encode_utf16().chain(Some(0)).collect() }

    /// Some(ico): identidade do J.J; None: volta ao padrão do programa.
    pub unsafe fn marcar(hwnd: *mut c_void, ico: Option<&std::path::Path>) -> bool {
        CoInitializeEx(std::ptr::null(), 0x2); // apartamento; se já iniciado, segue
        let mut loja: *mut c_void = std::ptr::null_mut();
        if SHGetPropertyStoreForWindow(hwnd, &IID_IPROPERTYSTORE, &mut loja) < 0 || loja.is_null() {
            return false;
        }
        let vt = &**(loja as *mut *const VtLoja);
        let exe = std::env::current_exe().map(|e| format!("\"{}\"", e.display())).unwrap_or_default();
        let textos: Vec<(u32, Option<Vec<u16>>)> = match ico {
            Some(i) => vec![
                (RELAUNCH_COMANDO, Some(largo(&exe))),
                (RELAUNCH_ICONE, Some(largo(&format!("{},0", i.display())))),
                (RELAUNCH_NOME, Some(largo("Praxis CK"))),
                (ID, Some(largo(super::ID_JANELA_JJ))),
            ],
            // limpar: a identidade por último, como pede a documentação
            None => vec![(RELAUNCH_COMANDO, None), (RELAUNCH_ICONE, None), (RELAUNCH_NOME, None), (ID, None)],
        };
        let mut ok = true;
        for (pid, texto) in &textos {
            let chave = ChavePropriedade { fmtid: FMTID_AUMID, pid: *pid };
            let valor = match texto {
                Some(t) => Valor { vt: 31, r: [0; 3], p: t.as_ptr(), extra: 0 }, // VT_LPWSTR
                None => Valor { vt: 0, r: [0; 3], p: std::ptr::null(), extra: 0 }, // VT_EMPTY
            };
            ok &= (vt.set_value)(loja, &chave, &valor) >= 0;
        }
        ok &= (vt.commit)(loja) >= 0;
        (vt.release)(loja);
        ok
    }
}

/// Aplica (ou remove) a identidade do J.J na janela. Só faz algo no Windows.
#[allow(unused_variables)]
pub fn marcar_janela(hwnd: *mut std::ffi::c_void, ico: Option<&Path>) -> bool {
    #[cfg(windows)]
    unsafe {
        return janela::marcar(hwnd, ico);
    }
    #[cfg(not(windows))]
    false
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
