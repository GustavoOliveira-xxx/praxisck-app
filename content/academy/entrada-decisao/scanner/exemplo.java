import java.util.Scanner;

public class Main {
    public static void main(String[] args) {
        Scanner sc = new Scanner(System.in);

        System.out.print("Qual é o seu nome? ");
        String nome = sc.nextLine();          // a linha inteira

        System.out.print("Em que ano você nasceu? ");
        int ano = sc.nextInt();               // já vem como int

        int idade = 2026 - ano;               // conta direto com o valor lido
        System.out.println("Prazer, " + nome + "!");
        System.out.println("Em 2026 você completa " + idade + " anos.");
    }
}
