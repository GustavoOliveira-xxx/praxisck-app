import java.util.Scanner;

public class Main {
    public static void main(String[] args) {
        Scanner sc = new Scanner(System.in);
        int soma = 0, quantidade = 0, maior = 0;
        System.out.println("Digite números (0 encerra):");
        int n = sc.nextInt();
        while (n != 0) {                       // 0 é a sentinela
            soma += n;
            quantidade++;
            if (quantidade == 1 || n > maior) {
                maior = n;                     // o primeiro vira o maior
            }
            n = sc.nextInt();
        }
        if (quantidade > 0) {
            System.out.println("Soma: " + soma);
            System.out.printf("Média: %.2f%n", (double) soma / quantidade);
            System.out.println("Maior: " + maior);
        } else {
            System.out.println("Nenhum número digitado.");
        }
    }
}
