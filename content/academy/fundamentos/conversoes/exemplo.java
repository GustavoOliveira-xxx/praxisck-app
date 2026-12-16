public class Main {
    public static void main(String[] args) {
        String texto = " 42 ";
        int numero = Integer.parseInt(texto.trim());   // trim antes de converter
        System.out.println("Número + 1 = " + (numero + 1));

        double preco = Double.parseDouble("19.90");
        System.out.println("Preço em dobro: " + preco * 2);

        double nota = 8.75;
        System.out.println("Cast (int): " + (int) nota);                // 8
        System.out.println("Math.round: " + Math.round(nota));          // 9

        char letra = 'A';
        System.out.println("Código de A: " + (int) letra);              // 65
        System.out.println("Depois de A: " + (char) (letra + 1));       // B

        int maximo = Integer.MAX_VALUE;
        System.out.println("int no limite + 1 = " + (maximo + 1));      // negativo!
        System.out.println("long no limite + 1 = " + ((long) maximo + 1));
    }
}
