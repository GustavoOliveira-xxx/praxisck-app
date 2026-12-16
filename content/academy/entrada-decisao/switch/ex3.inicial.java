import java.util.Scanner;

public class Main {
    public static void main(String[] args) {
        Scanner sc = new Scanner(System.in);
        int mes = sc.nextInt();
        int ano = sc.nextInt();
        int dias = switch (mes) {
            case 1, 3, 5, 7, 8, 10, 12 -> 31;
            default -> 30;
        };
        System.out.println("Dias: " + dias);
    }
}
