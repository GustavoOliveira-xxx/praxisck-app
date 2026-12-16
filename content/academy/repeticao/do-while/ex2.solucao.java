import java.util.Scanner;

public class Main {
    public static void main(String[] args) {
        Scanner sc = new Scanner(System.in);
        int nota;
        do {
            System.out.print("Nota: ");
            nota = sc.nextInt();
            if (nota < 0 || nota > 10) {
                System.out.println("Nota inválida");
            }
        } while (nota < 0 || nota > 10);
        System.out.println("Nota registrada: " + nota);
    }
}
