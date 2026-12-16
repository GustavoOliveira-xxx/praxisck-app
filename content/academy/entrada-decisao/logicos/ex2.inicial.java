import java.util.Scanner;

public class Main {
    public static void main(String[] args) {
        Scanner sc = new Scanner(System.in);
        int idade = sc.nextInt();
        if (idade >= 18) {
            System.out.println("Voto obrigatório");
        } else {
            System.out.println("Não vota");
        }
    }
}
