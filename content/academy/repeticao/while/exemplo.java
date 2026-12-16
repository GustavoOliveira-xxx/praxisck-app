public class Main {
    public static void main(String[] args) {
        // dobra até passar de 1000
        int valor = 1;
        int voltas = 0;
        while (valor <= 1000) {
            valor = valor * 2;   // é isso que leva ao fim
            voltas++;
        }
        System.out.println("Passou de 1000 em " + voltas + " dobras: " + valor);

        // separa os dígitos de trás para frente
        int n = 2026;
        while (n > 0) {
            System.out.println("dígito: " + n % 10);
            n = n / 10;
        }
    }
}
