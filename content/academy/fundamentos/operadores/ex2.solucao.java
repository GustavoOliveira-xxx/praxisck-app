import java.util.Scanner;

public class Main {
    public static void main(String[] args) {
        Scanner sc = new Scanner(System.in);
        int n1 = sc.nextInt();
        int n2 = sc.nextInt();
        int n3 = sc.nextInt();
        // parênteses para somar antes; 3.0 para a divisão ser decimal
        double media = (n1 + n2 + n3) / 3.0;
        System.out.printf("Média: %.2f%n", media);
    }
}
