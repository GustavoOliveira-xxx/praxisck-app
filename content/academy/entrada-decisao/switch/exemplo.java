import java.util.Scanner;

public class Main {
    public static void main(String[] args) {
        Scanner sc = new Scanner(System.in);
        System.out.println("1 - Novo jogo");
        System.out.println("2 - Carregar");
        System.out.println("3 - Ajustes");
        System.out.print("Escolha: ");
        int opcao = sc.nextInt();

        // forma com seta: sem break, sem fall-through
        switch (opcao) {
            case 1 -> System.out.println("Começando do zero...");
            case 2 -> System.out.println("Carregando o último save...");
            case 3 -> System.out.println("Abrindo ajustes...");
            default -> System.out.println("Opção inválida");
        }

        // switch que devolve valor
        String humor = switch (opcao) {
            case 1 -> "animado";
            case 2 -> "nostálgico";
            default -> "curioso";
        };
        System.out.println("O J.J está " + humor + ".");
    }
}
