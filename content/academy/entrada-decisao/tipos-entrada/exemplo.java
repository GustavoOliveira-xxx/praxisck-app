import java.util.Scanner;

public class Main {
    public static void main(String[] args) {
        Scanner sc = new Scanner(System.in);

        System.out.print("Idade: ");
        int idade = sc.nextInt();
        sc.nextLine();                        // joga fora o Enter que sobrou

        System.out.print("Nome completo: ");
        String nome = sc.nextLine();          // agora lê a linha certa

        System.out.print("Altura (ex.: 1,65): ");
        double altura = sc.nextDouble();      // em português, com vírgula

        String primeiro = nome.split(" ")[0];
        System.out.println(primeiro + ", " + idade + " anos, " + altura + " m");
        System.out.printf("Altura formatada: %.2f m%n", altura);
    }
}
