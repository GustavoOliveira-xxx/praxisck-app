import java.util.Scanner;

public class Main {
    public static void main(String[] args) {
        Scanner sc = new Scanner(System.in);
        double peso = sc.nextDouble();
        double altura = sc.nextDouble();
        double imc = peso / (altura * altura);
        String faixa;
        if (imc < 18.5) {
            faixa = "Abaixo do peso";
        } else if (imc < 25) {
            faixa = "Peso normal";
        } else if (imc < 30) {
            faixa = "Sobrepeso";
        } else {
            faixa = "Obesidade";
        }
        System.out.printf("IMC: %.1f%n", imc);
        System.out.println("Faixa: " + faixa);
    }
}
