import java.util.Scanner;

public class Main {
    public static void main(String[] args) {
        Scanner sc = new Scanner(System.in);
        System.out.print("Qual é o seu nome? ");
        String nome = sc.nextLine();          // espera uma linha no stdin
        System.out.println("Prazer, " + nome + "! Eu fui compilado agora há pouco.");
    }
}
