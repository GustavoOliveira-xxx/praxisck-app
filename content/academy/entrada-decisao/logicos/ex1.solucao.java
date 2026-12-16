import java.util.Scanner;

public class Main {
    public static void main(String[] args) {
        Scanner sc = new Scanner(System.in);
        int n = sc.nextInt();
        if (n >= 1 && n <= 100) {   // as duas pontas incluídas
            System.out.println("Dentro");
        } else {
            System.out.println("Fora");
        }
    }
}
