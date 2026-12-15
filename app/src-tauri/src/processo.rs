//! Controles de processo filho: ambiente mínimo (sem chaves nem variáveis
//! herdadas como JAVA_TOOL_OPTIONS), sem janela de console no Windows e
//! encerramento da árvore inteira. Isto NÃO é sandbox: o código Java roda
//! com as permissões do usuário (ver SECURITY.md).

use std::path::Path;
use std::process::{Child, Command};

/// Limpa o ambiente e repõe só o necessário para a JVM funcionar.
pub fn ambiente_minimo(cmd: &mut Command, jdk_bin: Option<&Path>) {
    cmd.env_clear();
    let manter: &[&str] = if cfg!(windows) {
        &["SystemRoot", "SystemDrive", "WINDIR", "TEMP", "TMP", "USERPROFILE", "LOCALAPPDATA", "APPDATA", "HOMEDRIVE", "HOMEPATH", "NUMBER_OF_PROCESSORS", "PROCESSOR_ARCHITECTURE", "COMPUTERNAME", "USERNAME"]
    } else {
        &["HOME", "TMPDIR", "LANG", "LC_ALL", "USER", "DISPLAY"]
    };
    for k in manter {
        if let Some(v) = std::env::var_os(k) {
            cmd.env(k, v);
        }
    }
    let base = if cfg!(windows) {
        std::env::var("SystemRoot").map(|r| format!(r"{r}\System32")).unwrap_or_default()
    } else {
        "/usr/bin:/bin".to_string()
    };
    let path = match jdk_bin {
        Some(b) => format!("{}{}{}", b.display(), if cfg!(windows) { ";" } else { ":" }, base),
        None => base,
    };
    cmd.env("PATH", path);
}

#[cfg(windows)]
pub fn sem_janela(cmd: &mut Command) {
    use std::os::windows::process::CommandExt;
    const CREATE_NO_WINDOW: u32 = 0x0800_0000;
    cmd.creation_flags(CREATE_NO_WINDOW);
}
#[cfg(not(windows))]
pub fn sem_janela(_cmd: &mut Command) {}

/// Agrupa o processo para poder encerrar filhos e netos juntos.
#[cfg(unix)]
pub fn preparar_grupo(cmd: &mut Command) {
    use std::os::unix::process::CommandExt;
    cmd.process_group(0);
}
#[cfg(windows)]
pub fn preparar_grupo(_cmd: &mut Command) {}

/// Dono da árvore de processos. No Windows usa um Job Object com
/// KILL_ON_JOB_CLOSE: fechar o handle encerra todos os processos do job.
pub struct Arvore {
    #[cfg(windows)]
    job: isize,
    #[cfg(unix)]
    pgid: i32,
}

impl Arvore {
    #[cfg(windows)]
    pub fn de(child: &Child) -> Self {
        use std::os::windows::io::AsRawHandle;
        use windows_sys::Win32::System::JobObjects::*;
        unsafe {
            let job = CreateJobObjectW(std::ptr::null(), std::ptr::null());
            if !job.is_null() {
                let mut info: JOBOBJECT_EXTENDED_LIMIT_INFORMATION = std::mem::zeroed();
                info.BasicLimitInformation.LimitFlags = JOB_OBJECT_LIMIT_KILL_ON_JOB_CLOSE;
                SetInformationJobObject(
                    job,
                    JobObjectExtendedLimitInformation,
                    &info as *const _ as *const _,
                    std::mem::size_of::<JOBOBJECT_EXTENDED_LIMIT_INFORMATION>() as u32,
                );
                AssignProcessToJobObject(job, child.as_raw_handle() as _);
            }
            Arvore { job: job as isize }
        }
    }
    #[cfg(unix)]
    pub fn de(child: &Child) -> Self {
        Arvore { pgid: child.id() as i32 }
    }

    pub fn encerrar(&self) {
        #[cfg(windows)]
        unsafe {
            if self.job != 0 {
                windows_sys::Win32::System::JobObjects::TerminateJobObject(self.job as _, 1);
            }
        }
        #[cfg(unix)]
        unsafe {
            libc::kill(-self.pgid, libc::SIGKILL);
        }
    }
}

impl Drop for Arvore {
    fn drop(&mut self) {
        #[cfg(windows)]
        unsafe {
            if self.job != 0 {
                windows_sys::Win32::Foundation::CloseHandle(self.job as _);
            }
        }
    }
}
