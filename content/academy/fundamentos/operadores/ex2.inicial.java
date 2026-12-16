import java.util.Scanner;

public class Main {
    public static void main(String[] args) {
        Scanner sc = new Scanner(System.in);
        int n1 = sc.nextInt();
        int n2 = sc.nextInt();
        int n3 = sc.nextInt();
        double media = n1 + n2 + n3 / 3;
        System.out.printf("Média: %.2f%n", media);
    }
}
