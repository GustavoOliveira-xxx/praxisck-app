//! Explicações estáticas em PT-BR para os erros mais comuns de iniciante
//! (RF-024). A mensagem original do javac/JVM é sempre mostrada junto;
//! isto só acrescenta contexto, nunca substitui.

/// Detalhes que o javac imprime nas linhas seguintes ao erro.
#[derive(Default, Debug)]
pub struct Contexto {
    pub simbolo: Option<String>,  // "variable nome", "class Scanner", "method somar(int)"
    pub local: Option<String>,    // "class Main"
    pub exigido: Option<String>,  // required: int,int
    pub recebido: Option<String>, // found:    int
}

impl Contexto {
    pub fn das_linhas<'a>(linhas: impl Iterator<Item = &'a str>) -> Self {
        let mut c = Contexto::default();
        for l in linhas {
            let l = l.trim();
            let valor = |p: &str| l.strip_prefix(p).map(|v| v.trim().to_string());
            if let Some(v) = valor("symbol:") { c.simbolo = Some(v); }
            else if let Some(v) = valor("location:") { c.local = Some(v); }
            else if let Some(v) = valor("required:") { c.exigido = Some(v); }
            else if let Some(v) = valor("found:") { c.recebido = Some(v); }
            else if l.contains(".java:") { break; }
        }
        c
    }
}

/// "class Main" → " na classe Main"; "variable i of type Item" → " em i (do tipo Item)".
fn local_pt(l: &str) -> String {
    if let Some(r) = l.strip_prefix("variable ") {
        if let Some((v, t)) = r.split_once(" of type ") { return format!(" em {v} (do tipo {t})"); }
        return format!(" em {r}");
    }
    for (en, pt) in [("class ", "na classe "), ("interface ", "na interface "), ("enum ", "no enum "), ("record ", "no record ")] {
        if let Some(r) = l.strip_prefix(en) { return format!(" {pt}{r}"); }
    }
    format!(" ({l})")
}

/// Classes comuns e o import que falta para cada uma.
fn import_de(classe: &str) -> Option<&'static str> {
    Some(match classe {
        "Scanner" => "java.util.Scanner",
        "ArrayList" => "java.util.ArrayList",
        "List" => "java.util.List",
        "HashMap" => "java.util.HashMap",
        "Map" => "java.util.Map",
        "HashSet" => "java.util.HashSet",
        "Set" => "java.util.Set",
        "Arrays" => "java.util.Arrays",
        "Random" => "java.util.Random",
        "LocalDate" => "java.time.LocalDate",
        "LocalDateTime" => "java.time.LocalDateTime",
        "BigDecimal" => "java.math.BigDecimal",
        "DecimalFormat" => "java.text.DecimalFormat",
        "HttpClient" => "java.net.http.HttpClient",
        "HttpRequest" => "java.net.http.HttpRequest",
        "HttpResponse" => "java.net.http.HttpResponse",
        "URI" => "java.net.URI",
        "Files" => "java.nio.file.Files",
        "Path" => "java.nio.file.Path",
        "Collections" => "java.util.Collections",
        "Optional" => "java.util.Optional",
        _ => return None,
    })
}

/// Explicação usando também as linhas de detalhe do javac (symbol, required, found).
pub fn compilacao_com(msg: &str, c: &Contexto) -> Option<String> {
    let m = msg.to_lowercase();
    if m.contains("cannot find symbol") {
        if let Some(sim) = &c.simbolo {
            let (tipo, nome) = sim.split_once(' ').unwrap_or(("", sim));
            let onde = c.local.as_deref().map(local_pt).unwrap_or_default();
            return Some(match tipo {
                "class" => match import_de(nome) {
                    Some(imp) => format!("O Java não conhece {nome}: falta o import. Coloque no topo do arquivo: import {imp}; (ou use a lâmpada / Ctrl+. para importar)."),
                    None => format!("O Java não conhece a classe {nome}. Confira a grafia (maiúsculas contam), se o arquivo {nome}.java existe no projeto ou se falta um import."),
                },
                "variable" => format!("A variável {nome} não existe aqui{onde}. Confira a grafia, se ela foi declarada antes desta linha e se não ficou presa dentro de outro bloco {{ }}."),
                "method" => {
                    let base = nome.split('(').next().unwrap_or(nome);
                    format!("Não existe um método {nome}{onde}. Confira o nome {base} (maiúsculas contam) e se os tipos dos argumentos batem com a declaração.")
                }
                _ => format!("O compilador não encontrou {sim}{onde}. Confira a grafia e se foi declarado."),
            });
        }
    }
    if m.contains("cannot be applied to given types") {
        if let (Some(e), Some(r)) = (&c.exigido, &c.recebido) {
            let e = if e == "no arguments" { "nenhum argumento".to_string() } else { format!("({e})") };
            let r = if r == "no arguments" { "nenhum argumento".to_string() } else { format!("({r})") };
            return Some(format!("A chamada não bate com a declaração: o método espera {e}, mas recebeu {r}. Confira a quantidade e a ordem dos argumentos."));
        }
    }
    compilacao(msg)
}

pub fn compilacao(msg: &str) -> Option<String> {
    let m = msg.to_lowercase();
    let t = |s: &str| Some(s.to_string());
    // tipos incompatíveis com orientação específica
    if let Some((de, para)) = tipos_incompativeis(msg) {
        let dica = match (de.as_str(), para.as_str()) {
            ("String", "int") | ("String", "long") => "Para transformar texto em número use Integer.parseInt(texto). Se o valor vem do Scanner, leia direto com nextInt().".to_string(),
            ("String", "double") => "Para transformar texto em número decimal use Double.parseDouble(texto), ou leia com nextDouble().".to_string(),
            ("int", "String") | ("double", "String") => "Para virar texto use String.valueOf(valor) ou \"\" + valor.".to_string(),
            ("double", "int") | ("long", "int") | ("float", "int") => "Guardar um número decimal num int perde as casas. Se for isso mesmo, faça o cast: (int) valor; senão, declare a variável como double.".to_string(),
            ("int", "boolean") | ("String", "boolean") => "Uma condição precisa dar true ou false. Talvez você quis comparar com == em vez de atribuir com =.".to_string(),
            _ => format!("O valor é {de}, mas a variável espera {para}. Mude o tipo da variável ou converta o valor."),
        };
        return Some(format!("Tipos diferentes: {de} não vira {para} sozinho. {dica}"));
    }
    if m.contains("cannot find symbol") {
        return t("O compilador não encontrou esse nome. Confira a grafia (Java diferencia maiúsculas), se a variável foi declarada antes de usar e se falta algum import, como java.util.Scanner.");
    }
    if m.contains("';' expected") {
        return t("Faltou um ponto e vírgula no fim da instrução. Em Java, diferente do JavaScript, ele é obrigatório.");
    }
    if m.contains("')' expected") || m.contains("'(' expected") {
        return t("Os parênteses não fecham. Conte os ( e os ) da linha: cada um que abre precisa de um que fecha.");
    }
    if m.contains("'{' expected") {
        return t("O Java esperava abrir um bloco com { aqui, por exemplo depois de class Nome ou da assinatura de um método.");
    }
    if m.contains("<identifier> expected") {
        return t("Há uma instrução solta dentro da classe, fora de qualquer método. Coloque esse código dentro do main ou de outro método.");
    }
    if m.contains("illegal start of expression") || m.contains("illegal start of type") {
        return t("O código ficou fora do lugar. Normalmente falta fechar uma chave } antes, ou há um método declarado dentro de outro método.");
    }
    if m.contains("'else' without 'if'") {
        return t("Esse else não tem um if logo antes. Confira se há um ; depois do if (...) ou se faltam as chaves { } do if.");
    }
    if m.contains("cannot be dereferenced") {
        return t("Tipos primitivos (int, double, char, boolean) não têm métodos. Não dá para fazer numero.length(), por exemplo. Para texto use String; para comparar char use ==.");
    }
    if m.contains("bad operand types for binary operator") {
        return t("Esse operador não funciona com esses tipos. Exemplos: comparar String com número, ou usar && com algo que não é true/false.");
    }
    if m.contains("incomparable types") {
        return t("Esses dois valores não podem ser comparados com ==, porque são de tipos diferentes. Converta um deles antes.");
    }
    if m.contains("unreported exception") {
        return t("Esse comando pode lançar uma exceção que o Java obriga a tratar. Envolva em try { ... } catch (Exception e) { ... } ou acrescente throws Exception na assinatura do método.");
    }
    if m.contains("cannot return a value from method whose result type is void") || m.contains("incompatible types: unexpected return value") {
        return t("Um método void não devolve nada. Tire o valor do return, ou troque void pelo tipo que você quer devolver (ex.: int).");
    }
    if m.contains("break outside switch or loop") {
        return t("O break só funciona dentro de um laço (for, while) ou de um switch.");
    }
    if m.contains("has private access") {
        return t("Esse campo ou método é private: só a própria classe enxerga. Use um getter público ou mude o acesso.");
    }
    if m.contains("does not override abstract method") || m.contains("is not abstract and does not override") {
        return t("A classe implementa uma interface (ou herda de uma classe abstrata) mas não escreveu todos os métodos obrigatórios. A lâmpada / Ctrl+. pode gerar os que faltam.");
    }
    if m.contains("missing method body") {
        return t("O método terminou em ; sem corpo. Troque o ; por { ... } com o código do método.");
    }
    if m.contains("call to super must be first statement") || m.contains("call to this must be first statement") {
        return t("super(...) ou this(...) precisa ser a primeira linha do construtor.");
    }
    if m.contains("array required, but") {
        return t("Você usou [ ] num valor que não é um array. Para listas use lista.get(i); para texto use texto.charAt(i).");
    }
    if m.contains("orphaned case") || m.contains("orphaned default") {
        return t("Esse case está fora de um switch. Confira as chaves { } do switch.");
    }
    if m.contains("duplicate class") {
        return t("Existem duas classes com o mesmo nome no projeto. Renomeie uma delas ou apague a cópia.");
    }
    if m.contains("cannot find symbol") {
        return t("O compilador não encontrou esse nome. Confira a grafia (Java diferencia maiúsculas), se a variável foi declarada antes de usar e se falta algum import, como java.util.Scanner.");
    }
    if m.contains("';' expected") {
        return t("Faltou um ponto e vírgula no fim da instrução. Em Java, diferente do JavaScript, ele é obrigatório.");
    }
    if m.contains("incompatible types") && !m.contains("cannot be converted") {
        return t("O tipo do valor não combina com o tipo da variável. Ex.: guardar um double num int exige conversão explícita, como (int) valor.");
    }
    if m.contains("should be declared in a file named") {
        return t("Uma classe public precisa estar num arquivo com exatamente o mesmo nome. Ex.: public class Calculadora fica em Calculadora.java.");
    }
    if m.contains("missing return statement") {
        return t("O método promete devolver um valor, mas existe um caminho que termina sem return. Garanta um return em todos os caminhos.");
    }
    if m.contains("might not have been initialized") {
        return t("A variável pode ser usada sem ter recebido valor. Dê um valor inicial na declaração ou em todos os caminhos antes do uso.");
    }
    if m.contains("reached end of file while parsing") {
        return t("O arquivo acabou com alguma chave { sem o } correspondente. Confira se cada bloco foi fechado.");
    }
    if m.contains("unreachable statement") {
        return t("Essa linha nunca vai executar, porque vem depois de um return, break ou de um laço infinito.");
    }
    if m.contains("not a statement") {
        return t("Essa linha não é uma instrução válida sozinha. Talvez falte uma atribuição (=) ou a chamada de um método.");
    }
    if m.contains("non-static") && m.contains("static context") {
        return t("O main é static: ele só chama diretamente métodos e campos static. Marque o método como static ou crie um objeto para chamá-lo.");
    }
    if m.contains("already defined") {
        return t("Esse nome já foi declarado no mesmo escopo. Use outro nome ou reaproveite a variável existente.");
    }
    if m.contains("class, interface, enum, or record expected") || m.contains("class, interface, enum, or record expected") {
        return t("Há código fora de uma classe, ou uma chave } sobrando que fechou a classe antes da hora.");
    }
    if m.contains("unclosed string literal") {
        return t("Uma String começou com aspas e não foi fechada na mesma linha.");
    }
    if m.contains("possible lossy conversion") {
        return t("A conversão pode perder informação (ex.: double para int). Se for intencional, faça o cast: (int) valor.");
    }
    None
}

/// "incompatible types: String cannot be converted to int" → ("String", "int");
/// "possible lossy conversion from double to int" → ("double", "int").
fn tipos_incompativeis(msg: &str) -> Option<(String, String)> {
    let limpa = |t: &str| t.trim().trim_end_matches('.').to_string();
    if let Some(i) = msg.find(" cannot be converted to ") {
        let antes = msg[..i].rsplit(": ").next()?;
        return Some((limpa(antes), limpa(&msg[i + 24..])));
    }
    if let Some(i) = msg.find("possible lossy conversion from ") {
        let resto = &msg[i + 31..];
        let (de, para) = resto.split_once(" to ")?;
        return Some((limpa(de), limpa(para)));
    }
    None
}

pub fn execucao(stderr: &str) -> Option<String> {
    let t = |s: &str| Some(s.to_string());
    if stderr.contains("InputMismatchException") {
        return t("O Scanner esperava um tipo (ex.: nextInt) e recebeu outro texto. Digite um número inteiro, ou valide com hasNextInt() antes de ler.");
    }
    if stderr.contains("NoSuchElementException") {
        return t("O programa tentou ler uma entrada que não chegou (a entrada foi fechada). Confira quantas leituras o código faz.");
    }
    if stderr.contains("ArithmeticException") && stderr.contains("/ by zero") {
        return t("Divisão inteira por zero. Verifique o divisor antes de dividir, ex.: if (b != 0).");
    }
    if stderr.contains("NullPointerException") {
        return t("Algo valia null e foi usado como se fosse um objeto. Veja a linha indicada e confira qual variável não recebeu valor.");
    }
    if stderr.contains("IndexOutOfBoundsException") {
        let detalhe = stderr.lines().find(|l| l.contains("IndexOutOfBoundsException")).and_then(|l| {
            let n = l.split(|c: char| !c.is_ascii_digit() && c != '-').filter(|x| !x.is_empty() && *x != "-").collect::<Vec<_>>();
            match n.as_slice() { [i, tam, ..] => Some(format!(" Você pediu a posição {i}, mas o tamanho é {tam}: a última posição válida é {}.", tam.parse::<i64>().map(|t| t - 1).unwrap_or(0))), _ => None }
        }).unwrap_or_default();
        return Some(format!("Acesso a uma posição que não existe. Os índices vão de 0 até tamanho - 1.{detalhe}"));
    }
    if stderr.contains("NumberFormatException") {
        if let Some(v) = stderr.split("For input string: \"").nth(1).and_then(|r| r.split('"').next()) {
            return Some(format!("O texto \"{v}\" não é um número, então não pôde ser convertido. Confira o valor antes de converter (ex.: com um try/catch ou hasNextInt())."));
        }
        return t("O texto não pôde ser convertido em número (ex.: Integer.parseInt(\"abc\")). Confira o valor antes de converter.");
    }
    if stderr.contains("ClassCastException") {
        return t("Um objeto foi convertido (cast) para um tipo que ele não é. Confira o tipo real antes, por exemplo com instanceof.");
    }
    if stderr.contains("ConcurrentModificationException") {
        return t("A lista foi alterada (add/remove) enquanto era percorrida num for-each. Use um Iterator com it.remove(), ou percorra uma cópia.");
    }
    if stderr.contains("UnsupportedOperationException") {
        return t("Essa coleção não pode ser alterada (ex.: List.of(...) ou Arrays.asList). Crie uma cópia com new ArrayList<>(lista) antes de mudar.");
    }
    // rede e APIs
    if stderr.contains("BindException") {
        return t("A porta já está em uso: provavelmente a sua API ainda está rodando em outra execução (ou outro programa usa a porta). Cancele a execução anterior ou troque o número da porta.");
    }
    if stderr.contains("UnknownHostException") || stderr.contains("UnresolvedAddressException") {
        return t("O endereço do servidor não foi encontrado. Confira se a URL está escrita certa e se o PC está com internet.");
    }
    if stderr.contains("HttpConnectTimeoutException") || stderr.contains("HttpTimeoutException") {
        return t("O servidor demorou demais para responder. Tente de novo; se for uma API sua, veja se ela não travou num laço.");
    }
    if stderr.contains("ConnectException") {
        return t("Ninguém respondeu nesse endereço (conexão recusada). Se a API é sua, ela precisa estar rodando antes; se é da internet, confira a URL e a conexão.");
    }
    if stderr.contains("SSLHandshakeException") || stderr.contains("SSLException") {
        return t("Falha na conexão segura (https). Pode ser o relógio do PC errado, um antivírus ou proxy interceptando, ou um endereço com certificado inválido.");
    }
    if stderr.contains("IllegalArgumentException") && (stderr.contains("URI") || stderr.contains("Illegal character")) {
        return t("A URL tem caracteres inválidos (espaço, acento...). Monte o endereço só com o necessário, ou codifique o texto com URLEncoder.encode(texto, StandardCharsets.UTF_8).");
    }
    if stderr.contains("headers already sent") || stderr.contains("sendResponseHeaders") {
        return t("A resposta HTTP foi enviada duas vezes. Chame sendResponseHeaders uma única vez por requisição e use return logo depois de responder.");
    }
    if stderr.contains("StackOverflowError") {
        return t("Recursão sem fim: um método chama a si mesmo sem uma condição de parada.");
    }
    if stderr.contains("OutOfMemoryError") {
        return t("O programa usou memória demais, geralmente por um laço que cria objetos sem parar.");
    }
    if stderr.contains("Could not find or load main class") || stderr.contains("Não foi possível localizar nem carregar a classe principal") {
        return t("A classe principal não foi encontrada. Confira o nome escolhido e o package declarado no topo do arquivo.");
    }
    None
}

#[cfg(test)]
mod testes {
    #[test]
    fn reconhece_erros_comuns() {
        assert!(super::compilacao("error: ';' expected").is_some());
        assert!(super::compilacao("error: cannot find symbol").is_some());
        assert!(super::execucao("Exception in thread \"main\" java.util.InputMismatchException").is_some());
        assert!(super::compilacao("erro desconhecido").is_none());
    }

    #[test]
    fn explica_erros_de_rede() {
        assert!(super::execucao("Exception in thread \"main\" java.net.BindException: Address already in use").unwrap().contains("porta"));
        assert!(super::execucao("java.net.ConnectException\n\tat java.net.http/jdk.internal").unwrap().contains("recusada"));
        assert!(super::execucao("java.net.UnknownHostException: viacep.com.bt").unwrap().contains("endereço"));
    }

    #[test]
    fn explica_com_detalhes_do_javac() {
        use super::*;
        let c = Contexto::das_linhas(["        Scanner sc = new Scanner(System.in);", "        ^", "  symbol:   class Scanner", "  location: class Main"].into_iter());
        assert!(compilacao_com("cannot find symbol", &c).unwrap().contains("import java.util.Scanner;"));
        let c = Contexto::das_linhas(["  symbol:   variable totl", "  location: class Main"].into_iter());
        assert!(compilacao_com("cannot find symbol", &c).unwrap().contains("totl"));
        let c = Contexto::das_linhas(["  symbol:   method getPreco()", "  location: variable i of type Item"].into_iter());
        let x = compilacao_com("cannot find symbol", &c).unwrap();
        assert!(x.contains("em i (do tipo Item)"), "{x}");
        let x = compilacao("incompatible types: String cannot be converted to int").unwrap();
        assert!(x.contains("Integer.parseInt"), "{x}");
        assert!(compilacao("incompatible types: possible lossy conversion from double to int").unwrap().contains("(int)"));
        let c = Contexto::das_linhas(["  required: int,int", "  found:    int"].into_iter());
        assert!(compilacao_com("method somar in class Main cannot be applied to given types;", &c).unwrap().contains("(int,int)"));
        assert!(execucao("java.lang.NumberFormatException: For input string: \"abc\"").unwrap().contains("\"abc\""));
        let e = execucao("java.lang.ArrayIndexOutOfBoundsException: Index 5 out of bounds for length 3").unwrap();
        assert!(e.contains("posição 5") && e.contains("tamanho é 3") && e.contains("é 2"), "{e}");
    }
}
