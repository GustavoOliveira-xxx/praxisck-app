import java.util.Scanner;

public class Main {
    public static void main(String[] args) {
        Scanner sc = new Scanner(System.in);
        int saldo = 100;
        int opcao;
        do {
            System.out.print("1 depositar, 2 sacar, 3 saldo, 0 sair: ");
            opcao = sc.nextInt();
            switch (opcao) {
                case 1 -> {
                    System.out.print("Valor: ");
                    saldo = saldo + sc.nextInt();
                }
                case 2 -> {
                    System.out.print("Valor: ");
                    int valor = sc.nextInt();
                    if (valor > saldo) {
                        System.out.println("Saldo insuficiente");
                    } else {
                        saldo = saldo - valor;
                    }
                }
                case 3 -> System.out.println("Saldo: " + saldo);
                case 0 -> System.out.println("Até logo");
                default -> System.out.println("Opção inválida");
            }
        } while (opcao != 0);
    }
}
