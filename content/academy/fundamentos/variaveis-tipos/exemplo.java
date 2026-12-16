public class Main {
    public static void main(String[] args) {
        String nome = "Ada Lovelace";
        int ano = 1815;
        double altura = 1.65;
        boolean programadora = true;
        char inicial = nome.charAt(0);
        final int ANO_ATUAL = 2026;   // final: não muda mais

        System.out.println(nome + " (" + inicial + ")");
        System.out.println("Nasceu em " + ano + ", faria " + (ANO_ATUAL - ano) + " anos");
        System.out.println("Altura: " + altura);
        System.out.println("Programadora: " + programadora);

        var pontos = 10;     // o javac deduz int
        pontos = pontos + 5; // reatribuir pode; trocar de tipo não
        System.out.println("Pontos: " + pontos);
    }
}
