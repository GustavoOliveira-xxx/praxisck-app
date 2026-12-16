import java.util.Scanner;

public class Main {
    public static void main(String[] args) {
        Scanner sc = new Scanner(System.in);
        double peso = sc.nextDouble();     // em português: 70,5
        double altura = sc.nextDouble();   // 1,75
        double imc = peso / (altura * altura);
        System.out.printf("IMC: %.1f%n", imc);   // printf também usa vírgula
    }
}
