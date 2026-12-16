import java.util.Scanner;

public class Main {
    public static void main(String[] args) {
        Scanner sc = new Scanner(System.in);
        int troco = sc.nextInt();
        System.out.println("1 real: " + troco / 100);
        troco = troco % 100;                       // o que falta
        System.out.println("50 centavos: " + troco / 50);
        troco = troco % 50;
        System.out.println("25 centavos: " + troco / 25);
        troco = troco % 25;
        System.out.println("10 centavos: " + troco / 10);
        troco = troco % 10;
        System.out.println("5 centavos: " + troco / 5);
        System.out.println("1 centavo: " + troco % 5);
    }
}
