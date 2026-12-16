import java.util.Scanner;

public class Main {
    static void saudar(String nome) {
        System.out.println("Olá, " + nome + "!");
    }

    public static void main(String[] args) {
        Scanner sc = new Scanner(System.in);
        String primeiro = sc.nextLine();
        String segundo = sc.nextLine();
        saudar(primeiro);
        saudar(segundo);
    }
}
