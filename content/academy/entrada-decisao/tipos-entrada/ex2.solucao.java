import java.util.Scanner;

public class Main {
    public static void main(String[] args) {
        Scanner sc = new Scanner(System.in);
        System.out.print("Idade: ");
        int idade = sc.nextInt();
        sc.nextLine();                   // tira o Enter que o nextInt deixou
        System.out.print("Nome completo: ");
        String nome = sc.nextLine();
        System.out.println("Nome: " + nome);
        System.out.println("Idade: " + idade);
    }
}
