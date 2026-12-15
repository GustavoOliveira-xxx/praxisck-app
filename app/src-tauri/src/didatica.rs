//! Explicações estáticas em PT-BR para os erros mais comuns de iniciante
//! (RF-024). A mensagem original do javac/JVM é sempre mostrada junto;
//! isto só acrescenta contexto, nunca substitui.

pub fn compilacao(msg: &str) -> Option<String> {
    let m = msg.to_lowercase();
    let t = |s: &str| Some(s.to_string());
    if m.contains("cannot find symbol") {
        return t("O compilador não encontrou esse nome. Confira a grafia (Java diferencia maiúsculas), se a variável foi declarada antes de usar e se falta algum import, como java.util.Scanner.");
    }
    if m.contains("';' expected") {
        return t("Faltou um ponto e vírgula no fim da instrução. Em Java, diferente do JavaScript, ele é obrigatório.");
    }
    if m.contains("incompatible types") {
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
    if stderr.contains("ArrayIndexOutOfBoundsException") || stderr.contains("StringIndexOutOfBoundsException") || stderr.contains("IndexOutOfBoundsException") {
        return t("Acesso a uma posição que não existe. Os índices vão de 0 até tamanho - 1.");
    }
    if stderr.contains("NumberFormatException") {
        return t("O texto não pôde ser convertido em número (ex.: Integer.parseInt(\"abc\")). Confira o valor antes de converter.");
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
}
