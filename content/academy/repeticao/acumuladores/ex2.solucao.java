import java.util.Scanner;

public class Main {
    public static void main(String[] args) {
        Scanner sc = new Scanner(System.in);
        System.out.print("Quantidade: ");
        int qtd = sc.nextInt();
        double soma = 0;
        double maior = -1;              // notas nunca são negativas
        int aprovados = 0;
        for (int i = 1; i <= qtd; i++) {
            System.out.print("Nota " + i + ": ");
            double nota = sc.nextDouble();
            soma += nota;
            if (nota > maior) {
                maior = nota;
            }
            if (nota >= 7) {
                aprovados++;
            }
        }
        System.out.println();
        System.out.printf("Média: %.1f%n", soma / qtd);
        System.out.printf("Maior: %.1f%n", maior);
        System.out.println("Aprovados: " + aprovados);
    }
}
