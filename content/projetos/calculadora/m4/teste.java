public class TesteMissao {
    public static void main(String[] args) {
        System.out.println("somar(2.5, 1.5) = " + Main.somar(2.5, 1.5));
        System.out.println("subtrair(1, 3) = " + Main.subtrair(1, 3));
        System.out.println("multiplicar(2, 3.5) = " + Main.multiplicar(2, 3.5));
        System.out.println("dividir(7, 2) = " + Main.dividir(7, 2));
        System.out.println("valida(+) = " + Main.operacaoValida("+"));
        System.out.println("valida(/) = " + Main.operacaoValida("/"));
        System.out.println("valida(x) = " + Main.operacaoValida("x"));
        System.out.println("calcular(6, *, 7) = " + Main.calcular(6, "*", 7));
        System.out.println("calcular(1, -, 4) = " + Main.calcular(1, "-", 4));
    }
}
