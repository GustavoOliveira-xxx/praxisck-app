import java.util.Scanner;

public class Main {
    public static void main(String[] args) {
        Scanner sc = new Scanner(System.in);
        int nota = sc.nextInt();
        if (nota > 10) {                 // primeiro o que não vale
            System.out.println("Nota inválida");
        } else if (nota < 0) {
            System.out.println("Nota inválida");
        } else if (nota >= 7) {          // do maior para o menor
            System.out.println("Aprovado");
        } else if (nota >= 5) {
            System.out.println("Recuperação");
        } else {
            System.out.println("Reprovado");
        }
    }
}
