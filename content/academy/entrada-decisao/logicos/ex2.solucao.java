import java.util.Scanner;

public class Main {
    public static void main(String[] args) {
        Scanner sc = new Scanner(System.in);
        int idade = sc.nextInt();
        if (idade < 16) {
            System.out.println("Não vota");
        } else if ((idade >= 16 && idade <= 17) || idade > 70) {   // duas faixas, um ||
            System.out.println("Voto facultativo");
        } else {
            System.out.println("Voto obrigatório");
        }
    }
}
