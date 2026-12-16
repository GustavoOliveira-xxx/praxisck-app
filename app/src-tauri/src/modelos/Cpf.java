import java.util.Scanner;

/**
 * Validador de CPF (roda só no seu PC, sem internet).
 *
 * Ele confere os 2 últimos dígitos, que são calculados a partir dos 9 primeiros.
 * Isso diz se o número é bem formado, não se a pessoa existe: consultar dados
 * de um CPF de verdade exige serviço pago e autorizado (e cuidado com a LGPD).
 */
public class Main {

    public static void main(String[] args) {
        Scanner entrada = new Scanner(System.in);
        System.out.print("Digite um CPF: ");
        String cpf = entrada.nextLine();
        if (valido(cpf)) {
            System.out.println("CPF válido: os dígitos verificadores conferem.");
        } else {
            System.out.println("CPF inválido.");
        }
    }

    static boolean valido(String texto) {
        String cpf = texto.replaceAll("\\D", ""); // tira pontos e traço
        if (cpf.length() != 11 || cpf.chars().distinct().count() == 1) {
            return false; // tamanho errado ou tudo igual (111.111.111-11)
        }
        return digito(cpf, 9) == cpf.charAt(9) - '0'
                && digito(cpf, 10) == cpf.charAt(10) - '0';
    }

    /** Calcula um dígito verificador usando os n primeiros números do CPF. */
    static int digito(String cpf, int n) {
        int soma = 0;
        for (int i = 0; i < n; i++) {
            int numero = cpf.charAt(i) - '0';
            soma += numero * (n + 1 - i); // pesos 10, 9, 8... (ou 11, 10, 9...)
        }
        int resto = (soma * 10) % 11;
        return resto == 10 ? 0 : resto;
    }
}
