public class TesteDesafio {
    public static void main(String[] args) {
        System.out.println("tamanho(abcdefgh) = " + Main.temTamanho("abcdefgh"));
        System.out.println("tamanho(abc) = " + Main.temTamanho("abc"));
        System.out.println("maiuscula(abC) = " + Main.temMaiuscula("abC"));
        System.out.println("maiuscula(abc1) = " + Main.temMaiuscula("abc1"));
        System.out.println("digito(a1) = " + Main.temDigito("a1"));
        System.out.println("digito(vazia) = " + Main.temDigito(""));
    }
}
