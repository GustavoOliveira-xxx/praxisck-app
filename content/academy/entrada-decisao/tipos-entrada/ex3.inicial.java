import java.util.Scanner;

public class Main {
    public static void main(String[] args) {
        Scanner sc = new Scanner(System.in);
        double peso = Double.parseDouble(sc.nextLine());
        double altura = Double.parseDouble(sc.nextLine());
        double imc = peso / (altura * altura);
        System.out.printf("IMC: %.1f%n", imc);
    }
}
