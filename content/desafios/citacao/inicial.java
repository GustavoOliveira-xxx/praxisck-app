import java.util.Scanner;

public class Main {
    public static void main(String[] args) {
        Scanner sc = new Scanner(System.in);
        String nome = sc.nextLine();
        String sobrenome = sc.nextLine();
        System.out.println("Citação: " + sobrenome + ", " + nome);
    }
}
