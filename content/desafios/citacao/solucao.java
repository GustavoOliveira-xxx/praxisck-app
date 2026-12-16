import java.util.Scanner;

public class Main {
    public static void main(String[] args) {
        Scanner sc = new Scanner(System.in);
        String nome = sc.nextLine().trim();          // tira espaços das pontas
        String sobrenome = sc.nextLine().trim();
        String inicial = nome.substring(0, 1).toUpperCase();
        System.out.println("Citação: " + sobrenome.toUpperCase() + ", " + inicial + ".");
    }
}
