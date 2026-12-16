import java.util.Scanner;

public class Main {
    public static void main(String[] args) {
        Scanner sc = new Scanner(System.in);
        int secreto = sc.nextInt();
        int palpite;
        int tentativas = 0;
        do {
            palpite = sc.nextInt();
            tentativas++;
            if (palpite < secreto) {
                System.out.println("Maior");
            } else if (palpite > secreto) {
                System.out.println("Menor");
            }
        } while (palpite != secreto);
        if (tentativas == 1) {
            System.out.println("Acertou em 1 tentativa");
        } else {
            System.out.println("Acertou em " + tentativas + " tentativas");
        }
    }
}
