import java.util.Scanner;

public class Main {
    public static void main(String[] args) {
        Scanner sc = new Scanner(System.in);
        double peso = sc.nextDouble();
        double altura = sc.nextDouble();
        double imc = peso / altura;
        System.out.printf("IMC: %.1f%n", imc);
    }
}
