import java.util.Scanner;

public class Main {
    public static void main(String[] args) {
        Scanner sc = new Scanner(System.in);
        String nome = sc.nextLine();
        System.out.println("Maiúsculas: " + nome.toUpperCase()); // String nova
        System.out.println("Tamanho: " + nome.length());         // conta espaços também
    }
}
