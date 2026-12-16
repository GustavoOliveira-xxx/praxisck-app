import java.util.Scanner;

public class Main {
    public static void main(String[] args) {
        Scanner sc = new Scanner(System.in);
        int nota;                       // existe fora do bloco
        int tentativas = 0;
        do {
            System.out.print("Nota (0 a 10): ");
            nota = sc.nextInt();
            tentativas++;
            if (nota < 0 || nota > 10) {
                System.out.println("Fora da faixa, tente de novo.");
            }
        } while (nota < 0 || nota > 10); // repete enquanto inválida
        System.out.println("Nota " + nota + " aceita na tentativa " + tentativas + ".");
    }
}
