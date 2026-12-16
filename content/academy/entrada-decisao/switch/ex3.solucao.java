import java.util.Scanner;

public class Main {
    public static void main(String[] args) {
        Scanner sc = new Scanner(System.in);
        int mes = sc.nextInt();
        int ano = sc.nextInt();
        int dias = switch (mes) {
            case 1, 3, 5, 7, 8, 10, 12 -> 31;
            case 4, 6, 9, 11 -> 30;
            case 2 -> {
                boolean bissexto = (ano % 4 == 0 && ano % 100 != 0) || ano % 400 == 0;
                if (bissexto) {
                    yield 29;          // yield devolve o valor de um bloco
                }
                yield 28;
            }
            default -> 0;              // 0 marca mês inválido
        };
        if (dias == 0) {
            System.out.println("Mês inválido");
        } else {
            System.out.println("Dias: " + dias);
        }
    }
}
