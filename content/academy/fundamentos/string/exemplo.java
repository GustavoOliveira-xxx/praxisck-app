public class Main {
    public static void main(String[] args) {
        String frase = "  Praxis CK ensina Java  ";
        String limpa = frase.trim();                 // tira os espaços das pontas
        System.out.println("[" + limpa + "]");
        System.out.println("Tamanho: " + limpa.length());
        System.out.println("Maiúsculas: " + limpa.toUpperCase());
        System.out.println("Primeira letra: " + limpa.charAt(0));
        int pos = limpa.indexOf("Java");             // onde começa "Java"
        System.out.println("Java começa na posição " + pos);
        System.out.println("Pedaço: " + limpa.substring(0, 9));
        System.out.println(limpa.replace("Java", "você"));

        String a = "sim";
        String b = new String("sim");                // outro objeto, mesmo texto
        System.out.println("a == b ? " + (a == b));        // false
        System.out.println("a.equals(b) ? " + a.equals(b)); // true
    }
}
